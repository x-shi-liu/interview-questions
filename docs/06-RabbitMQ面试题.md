# RabbitMQ 面试题

## 一、基础概念

### 1. RabbitMQ 核心概念

**问题：请说明 RabbitMQ 的核心组件**

**参考答案：**

| 组件 | 说明 | 作用 |
| :--- | :--- | :--- |
| **Producer（生产者）** | 发送消息的应用 | 创建消息并发送到交换机 |
| **Consumer（消费者）** | 接收消息的应用 | 从队列获取消息并处理 |
| **Broker（代理）** | RabbitMQ 服务器 | 接收、存储、转发消息 |
| **Exchange（交换机）** | 消息路由 | 根据路由键将消息发送到队列 |
| **Queue（队列）** | 消息存储 | 存储消息直到被消费 |
| **Binding（绑定）** | 交换机和队列关系 | 通过路由键绑定 |
| **Routing Key（路由键）** | 路由规则 | 决定消息发送到哪个队列 |
| **Connection（连接）** | TCP 连接 | 客户端与 Broker 的连接 |
| **Channel（通道）** | 虚拟连接 | 复用 Connection，减少资源消耗 |

**消息流转流程：**
```
Producer → Connection → Channel → Exchange → Binding → Queue → Channel → Consumer
```

---

### 2. Exchange 类型

**问题：RabbitMQ 有哪些交换机类型？**

**参考答案：**

| 交换机类型 | 说明 | 路由规则 | 使用场景 |
| :--- | :--- | :--- | :--- |
| **Direct** | 精确匹配 | Routing Key 完全相同 | 点对点、定向路由 |
| **Fanout** | 广播 | 发送到所有绑定的队列 | 广播、发布订阅 |
| **Topic** | 主题匹配 | Routing Key 支持通配符 | 灵活路由、多条件 |
| **Headers** | 头部匹配 | 根据 Headers 匹配 | 复杂条件路由 |

**示例：**

```java
// 1. Direct Exchange
// 生产者
rabbitTemplate.convertAndSend("direct-exchange", "order", "订单消息");

// 配置队列绑定
@Bean
public Binding directBinding() {
    return BindingBuilder.bind(queue())
        .to(directExchange())
        .with("order");  // 路由键必须完全匹配
}

// 2. Fanout Exchange
// 生产者
rabbitTemplate.convertAndSend("fanout-exchange", "", "广播消息");

// 配置队列绑定（忽略路由键）
@Bean
public Binding fanoutBinding() {
    return BindingBuilder.bind(queue())
        .to(fanoutExchange());
}

// 3. Topic Exchange
// 生产者
rabbitTemplate.convertAndSend("topic-exchange", "order.created", "订单创建");
rabbitTemplate.convertAndSend("topic-exchange", "order.paid", "订单支付");
rabbitTemplate.convertAndSend("topic-exchange", "user.registered", "用户注册");

// 配置队列绑定
@Bean
public Binding topicBinding1() {
    return BindingBuilder.bind(queue())
        .to(topicExchange())
        .with("order.*");  // 匹配 order. 开头的所有消息
}

@Bean
public Binding topicBinding2() {
    return BindingBuilder.bind(queue())
        .to(topicExchange())
        .with("*.created");  // 匹配所有 .created 的消息
}

// 通配符规则：
// * ：匹配一个单词
// # ：匹配零个或多个单词
```

---

### 3. 消息确认机制

**问题：RabbitMQ 如何保证消息不丢失？**

**参考答案：**

**三个层面保证消息不丢失：**

**1. 生产者确认（Publisher Confirm）：**
```yaml
spring:
  rabbitmq:
    publisher-confirm-type: correlated  # 开启确认
    publisher-returns: true  # 开启返回
```

```java
// 确认回调
@Component
public class ConfirmCallback implements RabbitTemplate.ConfirmCallback {
    @Override
    public void confirm(CorrelationData correlationData, boolean ack, String cause) {
        if (ack) {
            log.info("消息发送成功");
        } else {
            log.error("消息发送失败：{}", cause);
            // 重试或记录到数据库
        }
    }
}

// 返回回调（消息未路由到队列）
@Component
public class ReturnsCallback implements RabbitTemplate.ReturnsCallback {
    @Override
    public void returnedMessage(ReturnedMessage returned) {
        log.error("消息未路由：{}", returned.getMessage());
    }
}
```

**2. 持久化：**
```java
// 1. Exchange 持久化
@Bean
public DirectExchange exchange() {
    return new DirectExchange("order-exchange", true, false);
    // 参数：名称、持久化、自动删除
}

// 2. Queue 持久化
@Bean
public Queue queue() {
    return QueueBuilder.durable("order-queue").build();
}

// 3. Message 持久化（默认开启）
rabbitTemplate.convertAndSend(exchange, routingKey, message,
    new CorrelationData(UUID.randomUUID().toString()));
```

**3. 消费者确认（Manual ACK）：**
```yaml
spring:
  rabbitmq:
    listener:
      simple:
        acknowledge-mode: manual  # 手动确认
```

```java
@RabbitListener(queues = "order-queue")
public void handle(Message message, Channel channel) throws IOException {
    long deliveryTag = message.getMessageProperties().getDeliveryTag();
    try {
        // 处理业务
        orderService.process(message);

        // 确认消息
        channel.basicAck(deliveryTag, false);  // false：不批量确认
    } catch (Exception e) {
        log.error("处理失败", e);

        // 拒绝消息，requeue=true：重新入队
        channel.basicNack(deliveryTag, false, true);
    }
}
```

---

### 4. 死信队列

**问题：什么是死信队列？如何配置？**

**参考答案：**

**死信（DLX - Dead Letter Exchange）：**
```
消息变成死信的情况：
1. 消息被拒绝（basicReject/nack）且 requeue=false
2. 消息过期
3. 队列达到最大长度
```

**配置死信队列：**

```java
// 1. 声明死信交换机和队列
@Bean
public Queue deadLetterQueue() {
    return QueueBuilder.durable("dead-letter-queue").build();
}

@Bean
public DirectExchange deadLetterExchange() {
    return new DirectExchange("dead-letter-exchange", true, false);
}

@Bean
public Binding deadLetterBinding() {
    return BindingBuilder.bind(deadLetterQueue())
        .to(deadLetterExchange())
        .with("dead-letter");
}

// 2. 声明业务队列，指定死信交换机
@Bean
public Queue businessQueue() {
    return QueueBuilder.durable("business-queue")
        .withArgument("x-dead-letter-exchange", "dead-letter-exchange")
        .withArgument("x-dead-letter-routing-key", "dead-letter")
        .withArgument("x-message-ttl", 60000)  // 消息过期时间（毫秒）
        .build();
}
```

**死信队列处理：**
```java
@RabbitListener(queues = "dead-letter-queue")
public void handleDeadLetter(Message message) {
    log.error("死信消息：{}", message);

    // 记录到数据库、人工处理等
}
```

---

### 5. 延时队列

**问题：RabbitMQ 如何实现延时消息？**

**参考答案：**

**方案 1：TTL + 死信队列**

```java
// 1. 延时队列（带 TTL）
@Bean
public Queue delayQueue() {
    return QueueBuilder.durable("delay-queue")
        .withArgument("x-dead-letter-exchange", "business-exchange")
        .withArgument("x-dead-letter-routing-key", "business")
        .withArgument("x-message-ttl", 30000)  // 30 秒后变成死信
        .build();
}

// 2. 业务队列
@Bean
public Queue businessQueue() {
    return QueueBuilder.durable("business-queue").build();
}

// 3. 发送延时消息
rabbitTemplate.convertAndSend("delay-exchange", "delay", message);

// 4. 30 秒后消息路由到 business-queue，由消费者处理
```

**方案 2：延时插件（推荐）**

```bash
# 安装延时插件
rabbitmq-plugins enable rabbitmq_delayed_message_exchange
```

```java
// 声明延时交换机
@Bean
public CustomExchange delayExchange() {
    Map<String, Object> args = new HashMap<>();
    args.put("x-delayed-type", "direct");
    return new CustomExchange("delayed-exchange", "x-delayed-message", true, false, args);
}

// 发送延时消息
Message message = MessageBuilder.withBody("内容".getBytes())
    .setHeader("x-delay", 30000)  // 延时 30 秒
    .build();

rabbitTemplate.convertAndSend("delayed-exchange", "routing-key", message);
```

---

## 二、高可用架构

### 6. 集群模式

**问题：RabbitMQ 集群有哪些模式？**

**参考答案：**

**集群模式：**
```
1. 普通集群：
   - 多个节点共享元数据
   - 队列在每个节点都有副本
   - 消息只存储在创建队列的节点

2. 镜像集群（推荐）：
   - 队列镜像到多个节点
   - 主节点故障，自动切换到镜像节点
   - 需要配置策略
```

**配置镜像队列：**

```bash
# 方式 1：通过策略
rabbitmqctl set_policy ha-two "^two\." '{"ha-mode":"exactly","ha-params":2,"ha-sync-mode":"automatic"}'
# 所有以 two. 开头的队列镜像到 2 个节点

# 策略参数：
# ha-mode：all（所有节点）、exactly（指定数量）、nodes（指定节点）
# ha-params：节点数量或节点列表
# ha-sync-mode：automatic（自动同步）、manual（手动同步）
```

```yaml
# 方式 2：通过配置文件
rabbitmq:
  policies:
    ha-all:
      pattern: '.*'
      definition:
        ha-mode: all
        ha-sync-mode: automatic
      priority: 1
```

**联邦队列：**
```
- 跨地域、跨集群的消息同步
- 部署在不同地域的 RabbitMQ 节点
- 一个节点的消息自动转发到另一个节点
```

---

### 7. 消息幂等性

**问题：如何保证消息幂等性？**

**参考答案：**

**问题场景：**
```
消费者处理完消息后，ACK 网络超时
RabbitMQ 重新投递消息
消费者重复处理
```

**解决方案：**

**方案 1：唯一 ID + 去重表**

```java
// 生产者发送消息时带上唯一 ID
String messageId = UUID.randomUUID().toString();
Message message = MessageBuilder.withBody(content)
    .setHeader("messageId", messageId)
    .build();
rabbitTemplate.convertAndSend(exchange, routingKey, message);

// 消费者处理前检查是否已处理
@RabbitListener(queues = "order-queue")
public void handle(Message message) {
    String messageId = (String) message.getMessageProperties().getHeaders().get("messageId");

    // 检查是否已处理
    if (redisTemplate.hasKey("processed:" + messageId)) {
        log.info("消息已处理，跳过：{}", messageId);
        channel.basicAck(deliveryTag, false);
        return;
    }

    // 处理业务
    orderService.process(message);

    // 标记已处理
    redisTemplate.opsForValue().set("processed:" + messageId, "1", 24, TimeUnit.HOURS);

    channel.basicAck(deliveryTag, false);
}
```

**方案 2：数据库唯一约束**

```java
// 消息内容包含业务唯一键（如订单号）
@RabbitListener(queues = "order-queue")
public void handle(Message message) {
    OrderDTO dto = JSON.parseObject(message.getBody(), OrderDTO.class);

    try {
        // 数据库唯一约束保证幂等
        orderService.create(dto);
    } catch (DuplicateKeyException e) {
        log.info("订单已存在：{}", dto.getOrderNo());
    }
}
```

**方案 3：乐观锁**

```java
// 使用版本号
@RabbitListener(queues = "order-queue")
public void handle(Message message) {
    OrderDTO dto = JSON.parseObject(message.getBody(), OrderDTO.class);

    int updated = orderMapper.updateStatusAndVersion(
        dto.getOrderNo(),
        OrderStatus.PAID,
        dto.getVersion()  // 当前版本
    );

    if (updated == 0) {
        log.info("订单已处理或版本不一致：{}", dto.getOrderNo());
    }
}
```

---

### 8. 消息顺序性

**问题：如何保证消息消费顺序？**

**参考答案：**

**问题原因：**
```
一个队列多个消费者
消息并行处理，顺序无法保证
```

**解决方案：**

**方案 1：单消费者**

```yaml
spring:
  rabbitmq:
    listener:
      simple:
        concurrency: 1  # 只有一个消费者
        max-concurrency: 1
```

**方案 2：多队列（推荐）**

```java
// 根据 ID 分片到不同队列
public void send(Order order) {
    // 根据 order ID 计算
    int shard = order.getId() % 3;
    String queueName = "order-queue-" + shard;
    rabbitTemplate.convertAndSend(queueName, order);
}

// 每个队列单消费者，保证队列内顺序
@RabbitListener(queues = "order-queue-0", concurrency = 1)
public void handle0(Message message) { ... }

@RabbitListener(queues = "order-queue-1", concurrency = 1)
public void handle1(Message message) { ... }

@RabbitListener(queues = "order-queue-2", concurrency = 1)
public void handle2(Message message) { ... }

// 相同 ID 的消息在同一队列，保证顺序
```

**方案 3：业务层排序**

```java
// 消费者本地排序
List<Message> buffer = new ArrayList<>();

@RabbitListener(queues = "order-queue")
public void handle(Message message) {
    buffer.add(message);

    // 按序号排序后批量处理
    buffer.sort(Comparator.comparing(m -> m.getSequence()));
    processBatch(buffer);
    buffer.clear();
}
```

---

## 三、常见场景

### 9. 订单超时取消

**问题：如何用 RabbitMQ 实现订单超时自动取消？**

**参考答案：**

**方案 1：延时队列**

```java
// 1. 下单时发送延时消息
public void createOrder(Order order) {
    orderMapper.insert(order);

    // 30 分钟后取消
    Message message = MessageBuilder.withBody(JSON.toJSONBytes(order))
        .setHeader("x-delay", 30 * 60 * 1000)  // 30 分钟
        .build();

    rabbitTemplate.convertAndSend("delayed-exchange", "order.cancel", message);
}

// 2. 延时队列消费者
@RabbitListener(queues = "order-cancel-queue")
public void cancelOrder(Message message) {
    Order order = JSON.parseObject(message.getBody(), Order.class);

    // 检查订单是否已支付
    Order dbOrder = orderMapper.selectById(order.getId());
    if (dbOrder.getStatus() == OrderStatus.UNPAID) {
        // 取消订单
        orderMapper.updateStatus(order.getId(), OrderStatus.CANCELLED);

        // 恢复库存
        stockService.rollback(order.getProducts());

        log.info("订单超时取消：{}", order.getId());
    } else {
        log.info("订单已支付，不取消：{}", order.getId());
    }
}
```

**方案 2：定时任务 + 普通队列**

```java
// 1. 下单时发送到延时队列（带过期时间）
public void createOrder(Order order) {
    orderMapper.insert(order);

    rabbitTemplate.convertAndSend("delay-exchange", "order-cancel", order,
        new CorrelationData(order.getId()));
}

// 2. 定时任务扫描延时队列
@Scheduled(fixedDelay = 10000)  // 每 10 秒
public void processExpiredOrders() {
    List<Order> orders = orderMapper.selectExpiredOrders();
    for (Order order : orders) {
        cancelOrder(order);
    }
}
```

---

### 10. 消息堆积处理

**问题：消息堆积如何处理？**

**参考答案：**

**问题原因：**
```
生产速度 > 消费速度
消费者处理慢或挂了
```

**解决方案：**

**方案 1：增加消费者**

```yaml
spring:
  rabbitmq:
    listener:
      simple:
        concurrency: 5    # 最小消费者数
        max-concurrency: 20  # 最大消费者数
```

**方案 2：批量消费**

```java
@RabbitListener(queues = "order-queue", containerFactory = "batchFactory")
public void handleBatch(List<Message> messages) {
    // 批量处理
    List<Order> orders = messages.stream()
        .map(m -> JSON.parseObject(m.getBody(), Order.class))
        .collect(Collectors.toList());

    orderService.batchProcess(orders);

    // 批量确认
    for (Message message : messages) {
        channel.basicAck(message.getMessageProperties().getDeliveryTag(), false);
    }
}
```

**方案 3：临时扩容队列**

```java
// 1. 创建新的临时队列
String tempQueue = rabbitTemplate_adminQueue.createQueue("temp-queue");

// 2. 将堆积消息 shovel 到新队列
// rabbitmq_shovel 插件

// 3. 增加消费者处理临时队列
```

**方案 4：跳过非关键消息**

```java
// 只处理最新消息，旧消息记录到离线表
@RabbitListener(queues = "order-queue")
public void handle(Message message) {
    if (isExpired(message)) {
        // 记录到离线表，后续处理
        offlineService.save(message);
        channel.basicAck(deliveryTag, false);
        return;
    }

    // 正常处理
    orderService.process(message);
}
```

---

### 11. 消息重试

**问题：消费失败如何重试？**

**参考答案：**

**方案 1：Spring Retry**

```yaml
spring:
  rabbitmq:
    listener:
      simple:
        retry:
          enabled: true
          max-attempts: 3
          initial-interval: 2000  # 首次重试间隔
          multiplier: 2  # 倍数
          max-interval: 10000  # 最大间隔
```

```java
@RabbitListener(queues = "order-queue")
@Retryable(
    value = {Exception.class},
    maxAttempts = 3,
    backoff = @Backoff(delay = 2000, multiplier = 2)
)
public void handle(Message message) {
    orderService.process(message);
}

@Recover
public void recover(Exception e, Message message) {
    log.error("重试失败，记录：{}", message);
    // 最终失败处理：记录到数据库、发送告警等
}
```

**方案 2：手动重试队列**

```java
@RabbitListener(queues = "order-queue")
public void handle(Message message, Channel channel) {
    try {
        orderService.process(message);
        channel.basicAck(deliveryTag, false);
    } catch (Exception e) {
        Integer retryCount = (Integer) message.getMessageProperties()
            .getHeaders().get("x-retry-count");

        if (retryCount == null) retryCount = 0;
        retryCount++;

        if (retryCount >= 3) {
            // 超过重试次数，发送到死信队列
            channel.basicNack(deliveryTag, false, false);
            log.error("重试失败，发送到死信队列");
        } else {
            // 重新入队
            Message newMessage = MessageBuilder.withBody(message.getBody())
                .copyHeaders(message.getMessageProperties().getHeaders())
                .setHeader("x-retry-count", retryCount)
                .build();

            rabbitTemplate.send("retry-exchange", "retry", newMessage);
            channel.basicAck(deliveryTag, false);
            log.info("重试第 {} 次", retryCount);
        }
    }
}
```

---

### 12. 事务消息

**问题：如何保证本地事务和消息发送的一致性？**

**参考答案：**

**问题场景：**
```
1. 本地事务提交
2. 发送消息到 MQ（可能失败）

结果：数据库有数据，MQ 没消息
```

**方案 1：本地消息表（推荐）**

```java
@Transactional
public void createOrder(Order order) {
    // 1. 创建订单
    orderMapper.insert(order);

    // 2. 创建消息记录（同一事务）
    MessageRecord messageRecord = new MessageRecord();
    messageRecord.setContent(JSON.toJSONString(order));
    messageRecord.setStatus(MessageStatus.SENDING);
    messageRecordMapper.insert(messageRecord);
}

// 定时任务扫描待发送消息
@Scheduled(fixedDelay = 1000)
public void scanAndSend() {
    List<MessageRecord> records = messageRecordMapper.selectByStatus(MessageStatus.SENDING);

    for (MessageRecord record : records) {
        try {
            // 发送消息
            rabbitTemplate.convertAndSend("order-exchange", "order.created", record.getContent());

            // 更新状态
            messageRecordMapper.updateStatus(record.getId(), MessageStatus.SENT);
        } catch (Exception e) {
            log.error("发送失败", e);
            // 下次继续扫描
        }
    }
}
```

**方案 2：RabbitMQ 事务（不推荐，性能差）**

```java
// 开启事务
rabbitTemplate.setChannelTransacted(true);

@Transactional
public void createOrder(Order order) {
    // 1. 创建订单
    orderMapper.insert(order);

    // 2. 发送消息（在同一事务中）
    rabbitTemplate.convertAndSend("order-exchange", "order.created", order);

    // 3. 提交时一起提交
}

// 问题：性能差，阻塞时间长
```

---

## 四、踩坑点

### 13. 消费者幂等性问题

**问题：即使做了幂等，仍然重复消费？**

**参考答案：**

**常见原因：**

```java
// 1. Redis 过期时间太短
// 解决：延长过期时间
redisTemplate.opsForValue().set("processed:" + messageId, "1", 7, TimeUnit.DAYS);

// 2. Redis 挂了，幂等数据丢失
// 解决：使用数据库
if (messageRecordMapper.exists(messageId)) {
    return;
}
messageRecordMapper.insert(messageId);

// 3. 消息 ID 不唯一
// 确保 MessageId 全局唯一
String messageId = UUID.randomUUID().toString();

// 4. 并发消费导致的重复
// 增加分布式锁
String lockKey = "process:" + messageId;
if (redisTemplate.opsForValue().setIfAbsent(lockKey, "1", 30, TimeUnit.SECONDS)) {
    try {
        process(message);
    } finally {
        redisTemplate.delete(lockKey);
    }
} else {
    return;
}
```

---

### 14. 网络抖动导致重复消费

**问题：网络抖动时，ACK 可能丢失或延迟**

**参考答案：**

**问题：**
```
消费者发送 ACK
网络抖动，ACK 丢失
RabbitMQ 重新投递
消费者重复处理
```

**解决方案：**

```java
// 1. 增加超时时间
spring:
  rabbitmq:
    listener:
      simple:
        acknowledge-mode: manual
        default-requeue-rejected: false  // 拒绝不重新入队

// 2. 幂等处理（必须）
// 3. 优化网络，确保 ACK 到达
// 4. 使用 confirm callback 监控
```

---

### 15. 队列长度限制

**问题：队列无限增长导致内存溢出**

**参考答案：**

**设置队列长度限制：**

```java
// 1. 声明队列时指定最大长度
@Bean
public Queue queue() {
    return QueueBuilder.durable("order-queue")
        .maxLength(10000)  // 最大消息数
        .maxLengthBytes(10485760)  // 最大字节数（10MB）
        .overflow("reject-publish")  // 满了之后拒绝发布
        .build();
}

// overflow 选项：
// - drop-head：删除最老的消息
// - reject-publish：拒绝新消息（默认）
// - reject-publish-dlx：拒绝新消息并发送到死信队列
```

**监控队列长度：**

```java
// 定时检查队列长度
@Scheduled(fixedDelay = 60000)
public void checkQueueLength() {
    QueueInfo info = rabbitAdmin.getQueueInfo("order-queue");
    if (info.getMessageCount() > 8000) {
        // 告警
        alertService.send("队列堆积严重");
    }
}
```

---

## 总结

RabbitMQ 面试重点：
- **基础**：Exchange 类型、Routing Key、Binding
- **可靠性**：Publisher Confirm、持久化、Manual ACK
- **高级**：死信队列、延时队列、幂等性
- **高可用**：集群、镜像队列、联邦队列
- **场景**：订单超时、消息堆积、重试、事务消息
- **实践**：顺序性、限流、监控、告警
