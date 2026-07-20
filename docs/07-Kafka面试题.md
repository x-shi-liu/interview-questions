# Kafka 面试题

## 一、基础概念

### 1. Kafka 核心概念

**问题：请说明 Kafka 的核心概念**

**参考答案：**

| 概念 | 说明 | 作用 |
| :--- | :--- | :--- |
| **Topic（主题）** | 消息的分类 | 消息的逻辑分组 |
| **Partition（分区）** | Topic 的物理分片 | 提高并发和扩展性 |
| **Broker（代理）** | Kafka 服务器节点 | 存储和转发消息 |
| **Producer（生产者）** | 消息发送方 | 发送消息到 Topic |
| **Consumer（消费者）** | 消息接收方 | 从 Topic 订阅消息 |
| **Consumer Group（消费组）** | 消费者的逻辑分组 | 实现单播/多播 |
| **Offset（偏移量）** | 消息在分区中的位置 | 标记消费进度 |
| **Zookeeper** | 协调服务 | 存储元数据、Leader 选举 |
| **Controller** | Broker 中的一个 | 负责分区 Leader 选举 |

**架构图：**
```
Producer → Broker1 → Partition 0 (Leader)
        → Broker2 → Partition 1 (Leader) + Partition 0 (Follower)
        → Broker3 → Partition 2 (Leader) + Partition 1 (Follower)

Consumer Group A → 消费 Partition 0, 1
Consumer Group B → 消费 Partition 0, 1, 2
```

---

### 2. 分区机制

**问题：Kafka 为什么需要分区？如何分区？**

**参考答案：**

**分区的作用：**
```
1. 提高吞吐量：多个分区并行读写
2. 负载均衡：数据分布到多个 Broker
3. 顺序保证：同一分区内消息有序
4. 扩展性：单个 Topic 数据量可无限增长
```

**分区策略：**

```java
// 1. 指定分区
producer.send(new ProducerRecord<>("topic", 0, key, value));

// 2. 根据 Key 分区（Hash）
// hash(key) % partition_count
producer.send(new ProducerRecord<>("topic", key, value));

// 3. 轮询分区（Round-robin）
// 无 key 时，轮询选择分区
producer.send(new ProducerRecord<>("topic", value));

// 4. 自定义分区器
public class CustomPartitioner implements Partitioner {
    @Override
    public int partition(String topic, Object key, byte[] keyBytes,
                         Object value, byte[] valueBytes, Cluster cluster) {
        // 自定义分区逻辑
        return 0;
    }
}

// 配置
props.put("partitioner.class", "com.example.CustomPartitioner");
```

**分区数量设置：**
```
原则：分区数 = max(目标吞吐量 / 单分区吞吐量, 消费者数)

示例：
- 目标吞吐量：100MB/s
- 单分区吞吐量：20MB/s
- 消费者数：5

分区数 = max(100/20, 5) = 5
```

---

### 3. 副本机制

**问题：Kafka 副本如何工作？**

**参考答案：**

**副本类型：**
```
Leader：负责读写请求
Follower：从 Leader 同步数据，不处理客户端请求

ISR（In-Sync Replicas）：与 Leader 保持同步的副本集合
```

**副本同步流程：**
```
1. Producer 发送消息到 Leader

2. Leader 写入本地日志

3. Follower 从 Leader 拉取消息

4. Follower 写入本地日志

5. Follower 发送确认给 Leader

6. Leader 收到 ISR 中所有副本确认后，向 Producer 返回成功
```

**acks 参数：**

| acks | 说明 | 可靠性 | 性能 |
| :--- | :--- | :--- | :--- |
| **0** | 不等待确认 | 最低 | 最高 |
| **1** | 只等待 Leader 确认 | 中等 | 中等 |
| **-1/all** | 等待 ISR 所有副本确认 | 最高 | 最低 |

```java
// 配置
props.put("acks", "all");  // 推荐
```

**ISR 收缩：**
```
replica.lag.time.max.ms = 30000

# 如果 Follower 30 秒内未跟上 Leader，踢出 ISR
```

---

### 4. 消息生产流程

**问题：请描述 Kafka 的消息生产流程**

**参考答案：**

```
1. Serializer：序列化消息
2. Partitioner：选择分区
3. RecordAccumulator：缓存消息（32MB）
4. Sender：批量发送（batch.size = 16KB）
5. 请求发往 Leader
6. 等待响应（根据 acks）
7. 回调通知
```

**优化参数：**
```java
// 批量发送大小
props.put("batch.size", 16384);  // 16KB

// 等待时间
props.put("linger.ms", 10);  // 10 ms

// 缓冲区大小
props.put("buffer.memory", 33554432);  // 32MB

// 压缩
props.put("compression.type", "snappy");  // none, gzip, snappy, lz4, zstd
```

---

### 5. 消息消费流程

**问题：Kafka 消费者如何工作？**

**参考答案：**

**消费者类型：**
```
1. 独立消费者（Standalone）：不使用消费组
2. 消费组消费者（Group）：多个消费者共享订阅
```

**消费组工作原理：**
```
1. 组协调器（Group Coordinator）：Broker 中的一个

2. 消费者加入消费组：
   - 发送 JoinGroup 请求
   - 选举 Leader Consumer

3. Leader Consumer 分配分区：
   - 根据 partition.assignment.strategy
   - 发送 SyncGroup 请求

4. 消费者从分配的分区拉取消息

5. 定时发送心跳（Heartbeat）
   - heartbeat.interval.ms = 3000

6. 提交 Offset
```

**分区分配策略：**

| 策略 | 说明 |
| :--- | :--- |
| **Range** | 按范围分配 |
| **RoundRobin** | 轮询分配 |
| **Sticky** | 尽量保持上次的分配 |
| **CooperativeSticky** | 渐进式再平衡 |

---

## 二、高可用架构

### 6. 高效读写设计

**问题：Kafka 如何实现高性能读写？**

**参考答案：**

**1. 顺序写：**
```
磁盘顺序写速度远高于随机写
~600MB/s（顺序） vs ~100KB/s（随机）
```

**2. 零拷贝：**
```
传统：磁盘 → 内核缓冲区 → 用户缓冲区 → 内核 Socket 缓冲区 → 网卡
零拷贝：磁盘 → 内核缓冲区 → 网卡

使用 sendfile() 系统调用
```

**3. 页缓存：**
```
文件数据缓存在 Page Cache
不经过 JVM，减少 GC 压力
```

**4. 批量处理：**
```
批量发送、批量消费
减少网络往返
```

**5. 数据压缩：**
```
生产者压缩 → Broker 存储 → 消费者解压
减少网络和磁盘 I/O
```

---

### 7. Zookeeper 作用

**问题：Kafka 为什么依赖 Zookeeper？**

**参考答案：**

**Zookeeper 作用：**

| 作用 | 说明 |
| :--- | :--- |
| **Broker 注册** | Broker 启动时在 zk 注册 |
| **Topic 注册** | Topic 信息存储在 zk |
| **Controller 选举** | 选举一个 Broker 作为 Controller |
| **分区 Leader 选举** | 分区 Leader 挂了，从 ISR 选新 Leader |
| **消费组管理** | 存储消费组 Offset 和分区分配 |
| **ACL 管理** | 权限控制 |

**KRaft 模式（Kafka 3.0+）：**
```
移除 Zookeeper
使用 Kafka 内部的 Quorum Controller
减少组件，简化部署
```

---

### 8. Controller 选举

**问题：Controller 是如何选举的？**

**参考答案：**

```
1. Broker 启动时，尝试在 zk 创建临时节点 /controller

2. 成功创建的成为 Controller

3. 其他 Broker 监听该节点

4. Controller 挂掉：
   - Session 超时
   - 节点被删除
   - 触发新一轮选举

5. Controller 职责：
   - 分区 Leader 选举
   - 分区副本重新分配
   - 删除 Topic
   - 添加分区
```

**Controller 故障转移：**
```
Controller 挂掉 → zk 检测 → 通知其他 Broker → 新 Controller 当选
```

---

## 三、可靠性保证

### 9. 消息不丢失

**问题：Kafka 如何保证消息不丢失？**

**参考答案：**

**三个层面：**

**1. 生产者层面：**
```java
// 启用确认
props.put("acks", "all");

// 重试
props.put("retries", 3);
props.put("retry.backoff.ms", 100);

// 使用回调
producer.send(record, new Callback() {
    @Override
    public void onCompletion(RecordMetadata metadata, Exception exception) {
        if (exception != null) {
            // 处理失败
        }
    }
});
```

**2. Broker 层面：**
```properties
# 副本数
default.replication.factor = 3

# 最小同步副本数
min.insync.replicas = 2

# 不允许未清理 Leader
unclean.leader.election.enable = false

# 启用副本
log.flush.interval.messages = 1
```

**3. 消费者层面：**
```java
// 手动提交
props.put("enable.auto.commit", "false");

// 消费成功后提交
consumer.poll(Duration.ofMillis(100));
process(records);
consumer.commitSync();

// 或者消费前提交（可能丢消息）
consumer.poll(Duration.ofMillis(100));
consumer.commitSync();
process(records);  // 失败但已提交，消息丢失
```

---

### 10. 消息不重复消费

**问题：Kafka 如何保证消息不重复消费？**

**参考答案：**

**问题原因：**
```
1. 生产者重试导致重复
2. 消费者 Offset 提交失败，重新消费
```

**解决方案：**

**1. 消费者幂等性（推荐）：**
```java
// 唯一 ID 处理
@KafkaListener(topics = "order")
public void handle(ConsumerRecord<String, String> record) {
    String messageId = record.key();

    // 检查是否已处理
    if (redisTemplate.hasKey("processed:" + messageId)) {
        return;
    }

    // 处理业务
    orderService.process(record.value());

    // 标记已处理
    redisTemplate.opsForValue().set("processed:" + messageId, "1", 7, TimeUnit.DAYS);
}
```

**2. 事务消息：**
```java
// 生产者事务
props.put("transactional.id", "order-producer");

KafkaTransactionManager transactionManager = new KafkaTransactionManager(props);

@KafkaListener(topics = "order")
@Transactional
public void handle(ConsumerRecord<String, String> record) {
    // 本地事务 + Kafka 消息在同一事务中
    orderService.process(record.value());
    kafkaTemplate.send("success", record.key());
}
```

**3. 消费者事务：**
```java
// 将 Offset 和业务操作在同一事务中
props.put("isolation.level", "read_committed");

// 只消费已提交的消息
```

---

### 11. 消息顺序性

**问题：Kafka 如何保证消息顺序？**

**参考答案：**

**问题：**
```
- Topic 分区内有序
- 跨分区无序
- 消费组并行消费，可能无序
```

**解决方案：**

**1. 单分区单消费者：**
```
- 只能保证一个分区内有序
- 顺序性 = 性能
```

**2. 分区有序：**
```java
// 相同 Key 的消息发送到同一分区
producer.send(new ProducerRecord<>("topic", orderId, value));

// 消费者
@KafkaListener(topics = "order", concurrency = "1")  // 单线程
public void handle(ConsumerRecord<String, String> record) {
    // 同一分区内有序
}
```

**3. 内存排序：**
```java
// 消费者内存排序
BlockingQueue<Order> queue = new LinkedBlockingQueue<>();

@KafkaListener(topics = "order", concurrency = "4")
public void handle(ConsumerRecord<String, String> record) {
    queue.add(parse(record));
}

// 单线程处理，保证顺序
@Scheduled(fixedDelay = 10)
public void process() {
    Order order = queue.take();
    processOrder(order);
}
```

---

## 四、性能优化

### 12. 吞吐量优化

**问题：如何提高 Kafka 吞吐量？**

**参考答案：**

**生产者优化：**
```java
// 批量大小
props.put("batch.size", 32768);  // 32KB

// 等待时间
props.put("linger.ms", 20);

// 缓冲区大小
props.put("buffer.memory", 67108864);  // 64MB

// 压缩
props.put("compression.type", "lz4");

// 最大请求大小
props.put("max.request.size", 1048576);  // 1MB
```

**Broker 优化：**
```properties
# 网络线程数
num.network.threads = 8

# IO 线程数
num.io.threads = 16

# 日志刷盘
log.flush.interval.messages = 10000
log.flush.interval.ms = 1000
```

**消费者优化：**
```java
// 拉取大小
props.put("max.poll.records", 500);

// 会话超时
props.put("session.timeout.ms", 30000);

// 心跳间隔
props.put("heartbeat.interval.ms", 3000);

// 最大分区数
props.put("max.partition.fetch.bytes", 1048576);
```

---

### 13. 延迟优化

**问题：如何降低 Kafka 延迟？**

**参考答案：**

**1. 生产者：**
```java
// 关闭批量发送
props.put("linger.ms", 0);

// 减小批量大小
props.put("batch.size", 0);

// 使用 snappy 压缩
props.put("compression.type", "snappy");
```

**2. 消费者：**
```java
// 减少拉取间隔
props.put("fetch.min.wait.ms", 0);

// 减少拉取大小
props.put("max.partition.fetch.bytes", 10240);
```

**3. Broker：**
```properties
# 减少 Page Cache 压力
log.flush.interval.messages = 1
log.flush.interval.ms = 1
```

---

### 14. 集群规划

**问题：Kafka 集群如何规划？**

**参考答案：**

**规划要点：**

```
1. Broker 数量：至少 3 个（保证高可用）
2. 分区数：根据吞吐量和消费者数
3. 副本数：至少 2（通常 3）
4. 磁盘：SSD 推荐
5. 网络：万兆网卡
6. 内存：建议 32GB+
```

**分区数计算：**
```
目标吞吐量：1GB/s
单分区吞吐量：50MB/s
消费者数：10

分区数 = max(1000/50, 10) = 20
```

**JVM 配置：**
```bash
# Kafka Heap
KAFKA_HEAP_OPTS="-Xms16g -Xmx16g"

# GC
-XX:+UseG1GC
-XX:MaxGCPauseMillis=20
```

---

## 五、常见场景

### 15. 日志收集

**问题：如何用 Kafka 收集日志？**

**参考答案：**

**架构：**
```
应用 → Filebeat → Kafka → Logstash → ES → Kibana
```

**Topic 设计：**
```
1. 按服务分：service-app-logs, service-order-logs
2. 按环境分：logs-prod, logs-staging
3. 按日志级别分：logs-error, logs-access
```

**Partition 设计：**
```
- 日志量大，分区数多一些
- 建议按天或小时分区
```

---

### 16. 数据同步

**问题：如何用 Kafka 进行数据同步？**

**参考答案：**

**CDC（Change Data Capture）：**
```
MySQL → Debezium → Kafka → 目标库
```

**方案：**
```java
// Debezium 捕获 MySQL Binlog
// 发送到 Kafka
// 消费者写入目标库

@KafkaListener(topics = "mysql-cdc.order")
public void sync(String data) {
    Order order = JSON.parseObject(data, Order.class);

    // 写入目标库
    targetOrderService.upsert(order);
}
```

**幂等处理：**
```java
// 使用主键保证幂等
// 或者记录同步状态
```

---

### 17. 流式处理

**问题：如何使用 Kafka Streams？**

**参考答案：**

**KStream vs KTable：**
```
KStream：数据流，类似日志
KTable：变更日志，类似表
```

**示例：**
```java
// 词频统计
StreamsBuilder builder = new StreamsBuilder();

KStream<String, String> source = builder.stream("text-topic");

KTable<String, Long> counts = source
    .flatMapValues(value -> Arrays.asList(value.toLowerCase().split("\\W+")))
    .groupBy((key, word) -> word)
    .count();

counts.toStream().to("word-count-topic");

KafkaStreams streams = new KafkaStreams(builder.build(), props);
streams.start();
```

---

## 六、踩坑点

### 18. 消费者 Rebalance

**问题：Rebalance 导致消费暂停？**

**参考答案：**

**Rebalance 触发条件：**
```
1. 消费者加入/离开
2. 分区数变化
3. 消费者未及时发送心跳
```

**优化：**

```java
// 心跳间隔
props.put("heartbeat.interval.ms", 3000);

// 会话超时
props.put("session.timeout.ms", 30000);

// 最大 poll 间隔（重要）
props.put("max.poll.interval.ms", 300000);  // 5 分钟

// 增加处理时间，避免 Rebalance
```

**减少 Rebalance：**
```java
// 1. 增加 max.poll.interval.ms
// 2. 优化处理逻辑，减少处理时间
// 3. 使用独立线程处理消息
```

---

### 19. 消息积压

**问题：如何处理消息积压？**

**参考答案：**

**原因：**
```
- 消费速度 < 生产速度
- 消费者挂了
- 消费处理太慢
```

**解决方案：**

**方案 1：增加消费者**
```java
// 增加消费者数
@KafkaListener(topics = "order", concurrency = "10")
```

**方案 2：增加分区**
```bash
kafka-topics.sh --alter --topic order --partitions 20
```

**方案 3：批量消费**
```java
@KafkaListener(topics = "order", batch = "true")
public void handle(List<ConsumerRecord<String, String>> records) {
    batchProcess(records);
}
```

**方案 4：临时扩容**
```bash
# 创建新的消费组
# 消费积压数据
# 写回到原 Topic 或新 Topic
```

---

### 20. Offset 管理

**问题：Offset 管理不当导致消息丢失或重复？**

**参考答案：**

**问题：**
```java
// 自动提交（可能丢消息）
props.put("enable.auto.commit", "true");
props.put("auto.commit.interval.ms", 5000);

// 如果 5 秒内挂掉，从上次提交位置消费，消息丢失
```

**解决方案：**

```java
// 1. 手动提交（推荐）
props.put("enable.auto.commit", "false");

@KafkaListener(topics = "order")
public void handle(ConsumerRecord<String, String> record) {
    process(record.value());

    // 处理成功后提交
    consumer.commitSync();
}

// 2. 手动提交 Offset（更精确）
@KafkaListener(topics = "order")
public void handle(ConsumerRecord<String, String> record) {
    process(record.value());

    Map<TopicPartition, OffsetAndMetadata> offsets = new HashMap<>();
    offsets.put(new TopicPartition(record.topic(), record.partition()),
                new OffsetAndMetadata(record.offset() + 1));
    consumer.commitSync(offsets);
}

// 3. 存储到外部（数据库）
// 处理完成后存储 Offset 到数据库
// 下次从数据库读取 Offset
```

---

## 总结

Kafka 面试重点：
- **基础**：Topic、Partition、Broker、Consumer Group
- **原理**：分区策略、副本机制、ISR、生产/消费流程
- **可靠性**：acks、幂等性、事务、Offset 管理
- **高可用**：Controller 选举、Zookeeper 作用、KRaft
- **性能**：顺序写、零拷贝、批量、压缩
- **实践**：Rebalance 优化、消息积压、监控告警
