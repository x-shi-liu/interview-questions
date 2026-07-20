# Redis 面试题

## 一、数据结构与使用场景

### 1. Redis 5 种基础数据结构及使用场景

**问题：请说明 Redis 的 5 种基础数据结构及使用场景**

**参考答案：**

| 数据类型 | 底层实现 | 使用场景 | 常用命令 |
| :--- | :--- | :--- | :--- |
| **String** | SDS | 缓存、计数器、分布式锁、Session | GET, SET, INCR, DECR |
| **Hash** | 哈希表 + 压缩列表 | 对象存储、购物车 | HGET, HSET, HMGET |
| **List** | 双向链表 + 压缩列表 | 消息队列、最新列表 | LPUSH, RPUSH, LPOP, RPOP |
| **Set** | 哈希表 + 整数集合 | 标签、交集并集、随机元素 | SADD, SMEMBERS, SINTER |
| **ZSet** | 跳表 + 哈希表 | 排行榜、延时队列、范围查询 | ZADD, ZRANGE, ZRANK |

**代码示例：**
```bash
# String - 缓存
SET user:1001:name "张三"
GET user:1001:name

# String - 计数器
INCR article:1001:views  # 阅读量 +1

# Hash - 对象存储
HSET user:1001 name "张三" age 20 email "test@example.com"
HGET user:1001 name
HMGET user:1001 name age email

# List - 消息队列
LPUSH queue:order "订单1"
LPUSH queue:order "订单2"
RPOP queue:order  # FIFO

# List - 最新列表
LPUSH list:recent "新消息1"
LPUSH list:recent "新消息2"
LRANGE list:recent 0 9  # 最新 10 条

# Set - 标签
SADD user:1001:tags "java" "redis" "mysql"
SADD user:1002:tags "java" "mongodb"
SINTER user:1001:tags user:1002:tags  # 共同标签："java"

# ZSet - 排行榜
ZADD rank:sales 1000 "商品A" 2000 "商品B" 1500 "商品C"
ZREVRANGE rank:sales 0 9 WITHSCORES  # Top 10
ZRANK rank:sales "商品A"  # 排名
```

---

### 2. String 的 SDS 实现原理

**问题：为什么 Redis 用 SDS 而不是 C 字符串？**

**参考答案：**

**SDS（Simple Dynamic String）结构：**
```c
struct sdshdr {
    int len;        // 已使用长度
    int free;       // 剩余可用长度
    char buf[];     // 字节数组
};
```

**SDS vs C 字符串：**

| 特性 | C 字符串 | SDS |
| :--- | :--- | :--- |
| 获取长度 | O(n) | O(1) |
| 缓冲区溢出 | 可能发生 | 不会（扩容检查） |
| 修改字符串 | O(n) | O(1)（预分配） |
| 二进制安全 | 不支持 | 支持 |
| 内存分配 | 多次分配 | 空间预分配+惰性释放 |

**扩容策略：**
- len < 1MB：分配 2 * len + 1
- len >= 1MB：分配 len + 1MB + 1

---

### 3. Hash 扩容机制

**问题：Redis Hash 如何扩容？**

**参考答案：**

**负载因子：**
```c
load_factor = used_slots / size

// 扩容条件
// - 负载因子 >= 1 且没有正在执行 BGSAVE
// - 负载因子 > 5
```

**渐进式 rehash：**
```
1. 为 ht[1] 分配空间（是 ht[0] 的 2 倍）
2. 维护 rehashidx 索引，初始为 0
3. 每次增删改查时，迁移 ht[0] 中 rehashidx 位置的桶
4. rehashidx++，直到全部迁移完成
5. 释放 ht[0]，ht[1] 变为新的 ht[0]
```

**优势：**
- 避免一次性 rehash 导致阻塞
- 分摊到每次操作，对性能影响小

---

### 4. ZSet 跳表实现

**问题：ZSet 的底层实现原理是什么？**

**参考答案：**

**跳表（Skip List）：**
```
层级 4： 1 -----------> 7
层级 3： 1 ----> 4 ----> 7
层级 2： 1 --> 3 --> 4 --> 6 --> 7 --> 9
层级 1： 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9
```

**跳表特点：**
- 多层有序链表
- 查找从最高层开始，复杂度 O(log n)
- 插入时随机决定层数（概率 25% 递增一层）

**为什么用跳表而不是平衡树？**

| 对比项 | 跳表 | 平衡树 |
| :--- | :--- | :--- |
| 实现复杂度 | 简单 | 复杂（AVL、红黑树） |
| 范围查询 | 简单（遍历链表） | 需要中序遍历 |
| 内存占用 | 每个节点多级指针 | 每个节点固定指针 |

---

### 5. Bitmap 和 HyperLogLog

**问题：什么是 Bitmap 和 HyperLogLog？使用场景？**

**参考答案：**

**Bitmap（位图）：**
```bash
# 设置位
SETBIT key:login:2024-06-24 1001 1  # 用户 1001 今日登录

# 统计登录人数
BITCOUNT key:login:2024-06-24

# 计算连续登录天数
BITOP AND result key:login:2024-06-23 key:login:2024-06-24
BITCOUNT result

# 使用场景：签到、在线状态、布隆过滤器
```

**HyperLogLog（基数统计）：**
```bash
# 添加元素（错误率 0.81%）
PFADD page:home:uv user:1001 user:1002 user:1003

# 统计基数
PFCOUNT page:home:uv

# 合并多个 HyperLogLog
PFMERGE page:total:uv page:home:uv page:detail:uv

# 使用场景：UV 统计、去重统计
# 优势：内存占用固定（12KB）
```

---

## 二、持久化机制

### 6. RDB 和 AOF 对比（高频）

**问题：RDB 和 AOF 有什么区别？如何选择？**

**参考答案：**

| 特性 | RDB | AOF |
| :--- | :--- | :--- |
| **持久化方式** | 半持久化（定时保存） | 全持久化（每个写命令） |
| **文件大小** | 小（压缩） | 大（日志） |
| **恢复速度** | 快 | 慢 |
| **数据完整性** | 可能丢失最后一次快照 | 丢失最多 1 秒数据 |
| **性能影响** | fork 子进程，瞬时影响 | 每秒刷盘，持续影响 |
| **文件格式** | 二进制 | 文本（Append Only） |

**RDB 配置：**
```conf
# redis.conf
save 900 1      # 900 秒内至少 1 个 key 变化
save 300 10     # 300 秒内至少 10 个 key 变化
save 60 10000   # 60 秒内至少 10000 个 key 变化

rdbcompression yes
dbfilename dump.rdb
dir /var/lib/redis
```

**AOF 配置：**
```conf
appendonly yes
appendfilename "appendonly.aof"

# 同步策略
appendfsync always    # 每个写命令（最安全，最慢）
appendfsync everysec # 每秒同步（推荐）
appendfsync no       # OS 决定（最快，可能丢失）

# AOF 重写配置
auto-aof-rewrite-percentage 100  # 增长 100% 时触发
auto-aof-rewrite-min-size 64mb   # 最小 64MB
```

**AOF 重写：**
- 压缩 AOF 文件，删除冗余命令
- fork 子进程执行
- 重写期间新命令写入 AOF 重写缓冲区
- 完成后合并缓冲区

---

### 7. RDB 和 AOF 混合持久化

**问题：什么是混合持久化？有什么优势？**

**参考答案：**

**混合持久化（Redis 4.0+）：**
```conf
aof-use-rdb-preamble yes
```

**工作原理：**
- AOF 文件前半部分是 RDB 格式（快照）
- 后半部分是 AOF 格式（增量命令）

**优势：**
- 结合两者优点
- 恢复速度快（RDB 部分）
- 数据完整（AOF 部分）

---

## 三、高可用架构

### 8. 主从复制原理

**问题：Redis 主从复制原理是什么？**

**参考答案：**

**复制流程：**
```
1. Slave 连接 Master，发送 SYNC 命令

2. Master 执行 BGSAVE，生成 RDB
   - 同时将新写命令缓存到复制缓冲区

3. Master 发送 RDB 到 Slave

4. Slave 加载 RDB

5. Master 发送缓冲区增量命令

6. 后续持续同步增量命令
```

**全量同步 vs 增量同步：**
- 全量同步：Slave 首次连接或 offset 丢失
- 增量同步：通过 replication offset 和 backlog

**断线重连优化：**
```conf
# 复制积压缓冲区大小
repl-backlog-size 1mb

# 超过此时间未同步则全量同步
repl-timeout 60
```

---

### 9. Sentinel 哨兵机制

**问题：Sentinel 哨兵的工作原理是什么？**

**参考答案：**

**Sentinel 作用：**
- 监控：检查主从状态
- 通知：故障时通知管理员
- 自动故障转移（FAILOVER）

**主观下线 vs 客观下线：**
```
主观下线（SDOWN）：
- 单个 Sentinel 认为 Master 下线

客观下线（ODOWN）：
- 多数 Sentinel 认为 Master 下线（quorum）
```

**FAILOVER 流程：**
```
1. 发现 Master 客观下线

2. 选举 Leader Sentinel

3. Leader Sentinel 选择新 Master
   - 优先级（slave-priority）
   - 复制 offset 最大
   - run ID 最小

4. 提升新 Master
   - SLAVEOF NO ONE

5. 其他 Slave 指向新 Master
   - SLAVEOF new_master

6. 通知客户端新 Master 地址
```

**配置：**
```conf
# sentinel.conf
port 26379
sentinel monitor mymaster 127.0.0.1 6379 2  # 最后 2 是 quorum
sentinel down-after-milliseconds mymaster 5000
sentinel parallel-syncs mymaster 1
sentinel failover-timeout mymaster 60000
```

---

### 10. Redis Cluster 集群原理

**问题：Redis Cluster 的数据分片和故障转移原理？**

**参考答案：**

**数据分片（哈希槽）：**
```
- 共 16384 个槽（0-16383）
- 每个节点负责部分槽
- 计算：CRC16(key) % 16384

示例：
- 节点 A：0-5000
- 节点 B：5001-10000
- 节点 C：10001-16383
```

**ASK 重定向：**
```
客户端 → 节点 A：GET key
节点 A → 客户端：MOVED 槽号 节点 B
客户端 → 节点 B：GET key
```

**故障转移：**
```
1. 节点故障
2. 其他节点标记为 PFAIL
3. 多数节点标记为 FAIL
4. 从节点提升为主节点
5. 重新分配槽位
```

**集群配置：**
```conf
# redis.conf
cluster-enabled yes
cluster-config-file nodes.conf
cluster-node-timeout 15000
cluster-require-full-coverage yes
```

---

## 四、缓存设计与问题

### 11. 缓存穿透解决方案

**问题：什么是缓存穿透？如何解决？**

**参考答案：**

**问题描述：**
```
查询不存在的数据 → 缓存没有 → 查询数据库 → 数据库也没有

每次都查数据库，可能被打崩
```

**解决方案：**

```bash
# 方案 1：缓存空值
GET user:9999  # 不存在
SET user:9999 "" EX 300  # 缓存空值，5 分钟过期

# 方案 2：布隆过滤器
BF.ADD user:filter 1001  # 添加存在的用户 ID
BF.EXISTS user:filter 9999  # 检查是否存在
# 如果不存在，直接返回，不查数据库

# 方案 3：接口限流
# 对可疑请求（频繁查询不存在数据）限流

# 方案 4：缓存预加载
# 启动时加载热门数据到缓存
```

**布隆过滤器原理：**
```
- 一个很长的二进制向量和一组随机映射函数
- 优点：空间效率高，查询快
- 缺点：有一定误判率

使用：
Jedis 连接 RedisBloom 模块
```

---

### 12. 缓存击穿解决方案

**问题：什么是缓存击穿？如何解决？**

**参考答案：**

**问题描述：**
```
热点 key 过期
→ 大量请求同时查询
→ 都去查数据库
→ 数据库压力骤增
```

**解决方案：**

```bash
# 方案 1：互斥锁（SET NX）
# 请求 1
SET lock:product:1001 "1" NX EX 10
# 成功 → 查数据库 → 更新缓存
GET product:1001

# 请求 2
SET lock:product:1001 "1" NX EX 10
# 失败 → 等待 → 重试从缓存获取

# 方案 2：热点数据永不过期
# 逻辑过期（非 Redis 过期）
HSET product:1001 name "商品A" expire_time 1735699200
# 每次检查 expire_time
# 过期时异步更新，不阻塞请求

# 方案 3：多级缓存
# 本地缓存 + Redis 缓存
# Redis 挂了，本地缓存仍可用
```

---

### 13. 缓存雪崩解决方案

**问题：什么是缓存雪崩？如何解决？**

**参考答案：**

**问题描述：**
```
大量 key 同时过期
→ 大量请求查数据库
→ 数据库崩溃
```

**解决方案：**

```bash
# 方案 1：过期时间加随机值
SET key value EX 300 + RANDOM(0, 60)  # 300-360 秒

# 方案 2：缓存预热
# 启动时加载热点数据
for hot_key in hot_keys:
    SET hot_key value EX 3600

# 方案 3：熔断降级
# 数据库异常时，返回默认值
if (db_error):
    return "服务繁忙，请稍后再试"

# 方案 4：限流保护
# 限制每秒请求数
if (requests_per_second > threshold):
    return "请求过于频繁"

# 方案 5：主从集群
# 多个 Redis 实例，分散压力
```

---

### 14. 缓存一致性问题

**问题：数据库和缓存如何保证一致性？**

**参考答案：**

**场景：**
```
更新数据库 → 更新缓存（可能失败）
缓存和数据库不一致
```

**方案对比：**

| 方案 | 优点 | 缺点 |
| :--- | :--- | :--- |
| **先更新数据库，再更新缓存** | 简单 | 并发时可能不一致 |
| **先删除缓存，再更新数据库** | 避免旧数据覆盖缓存 | 并发时可能读到旧数据 |
| **先更新数据库，再删除缓存** | 推荐方案 | 删除失败时不一致 |
| **延时双删** | 更可靠 | 复杂 |

**延时双删（推荐）：**
```
1. 删除缓存
DEL cache:key

2. 更新数据库
UPDATE table SET ... WHERE id = 1

3. 延时再删除缓存
sleep(500ms)  // 等待数据库同步完成
DEL cache:key

// 或使用 MQ 延时消息
```

**Canal 监听 binlog：**
```
1. MySQL binlog 变化
2. Canal 监听并解析
3. 发送 MQ 消息
4. 消费者删除对应缓存

// 最终一致性，延迟 < 1 秒
```

---

### 15. 分布式锁实现

**问题：Redis 分布式锁如何实现？有什么坑？**

**参考答案：**

**SET NX + EXPIRE：**
```bash
# 加锁
SET lock:order:1001 "1" NX EX 10

# NX：不存在时才设置
# EX：过期时间（防止死锁）

# 执行业务
# ...

# 释放锁
DEL lock:order:1001
```

**问题与优化：**

```lua
-- 问题 1：删除了别人的锁
-- 线程 A 加锁
SET lock:order:1001 "A" NX EX 10

-- 线程 A 业务执行超过 10 秒，锁过期

-- 线程 B 加锁
SET lock:order:1001 "B" NX EX 10

-- 线程 A 执行完成，删除锁（删除了 B 的！）
DEL lock:order:1001

-- 解决：Lua 脚本原子操作
if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
else
    return 0
end

-- 问题 2：锁过期，业务未完成
-- 解决：看门狗（Redisson）
-- 自动续期

-- 问题 3：主从切换导致锁丢失
-- 主节点加锁成功
-- 主节点挂了，从节点还未同步
-- 从节点提升为主节点
-- 其他线程可以加锁

-- 解决：Redlock 算法（多个独立 Redis 节点）
```

**Redisson 实现：**
```java
RLock lock = redisson.getLock("lock:order:1001");

// 加锁（自动续期）
lock.lock();
try {
    // 业务逻辑
} finally {
    lock.unlock();
}

// 尝试加锁
if (lock.tryLock(10, 30, TimeUnit.SECONDS)) {
    // 10 秒内尝试获取，30 秒后自动释放
}
```

---

## 五、性能优化

### 16. 慢查询分析

**问题：如何分析 Redis 慢查询？**

**参考答案：**

```bash
# 查看慢查询配置
CONFIG GET slowlog*

# 慢查询阈值（微秒）
CONFIG SET slowlog-log-slower-than 10000  # 10 毫秒

# 慢查询条数
CONFIG SET slowlog-max-len 128

# 查看慢查询
SLOWLOG GET 10  # 最近 10 条

# 输出格式：
# 1) (integer) 5              # ID
# 2) (integer) 1635246123     # 时间戳
# 3) (integer) 15000          # 执行时间（微秒）
# 4) "GET" "user:1001"       # 命令
```

**常见慢查询原因：**
```bash
# 1. KEYS 命令（禁止）
KEYS user:*  # O(N)，阻塞

# 替代：SCAN
SCAN 0 MATCH user:* COUNT 100

# 2. HGETALL 大 Hash
HGETALL user:1001  # 字段多时慢

# 替代：HMGET
HMGET user:1001 name age email

# 3. 大集合操作
SMEMBERS large_set  # O(N)

# 替代：SSCAN
SSCAN large_set 0 COUNT 100

# 4. ZRANGE 大范围
ZRANGE large_zset 0 -1  # O(N + log(N))

# 替代：限制范围
ZRANGE large_zset 0 99
```

---

### 17. 内存优化

**问题：如何优化 Redis 内存使用？**

**参考答案：**

```bash
# 1. 查看内存使用
INFO memory

# 输出：
# used_memory_human: 1.5G
# used_memory_peak_human: 2G
# maxmemory_human: 4G

# 2. 设置最大内存
CONFIG SET maxmemory 2gb
CONFIG SET maxmemory-policy allkeys-lru

# 内存淘汰策略：
# - volatile-lru：删除设置了 TTL 的 LRU key
# - allkeys-lru：删除所有 LRU key（推荐）
# - volatile-ttl：删除即将过期的 key
# - allkeys-random：随机删除
# - noeviction：不删除，写入报错

# 3. 压缩列表优化
# Hash 小对象自动使用压缩列表
hash-max-ziplist-entries 512
hash-max-ziplist-value 64

# 4. 序列化优化
# 使用 Protobuf、MessagePack 代替 JSON
# 或使用 Redis Module（RedisJSON）

# 5. Key 命名优化
# 短 key 节省内存
user:1001:name  # 好
user:profile:1001:name:full  # 差

# 6. 数据结构选择
# 多个相关字段用 Hash 而不是多个 String
HSET user:1001 name "张三" age 20 email "test@example.com"
# 而不是
SET user:1001:name "张三"
SET user:1001:age 20
SET user:1001:email "test@example.com"
```

---

### 18. 大 key 问题

**问题：什么是大 key？如何处理？**

**参考答案：**

**大 key 定义：**
- String：value > 10KB
- List/Set/ZSet：元素 > 5000
- Hash：字段 > 5000

**危害：**
- 内存分布不均
- 读写阻塞
- 主从同步慢

**发现大 key：**
```bash
# 方式 1：redis-cli
redis-cli --bigkeys

# 方式 2：MEMORY 命令
MEMORY USAGE key:name

# 方式 3：SCAN + MEMORY
SCAN 0 MATCH * COUNT 1000
MEMORY USAGE each_key
```

**解决方案：**
```bash
# 1. 拆分大 key
# 原来
HSET big:hash field1 value1
HSET big:hash field2 value2
# ... 10000 个字段

# 改为
HSET hash:0 field1 value1
HSET hash:1 field2 value2
# ... 分散到多个 key

# 2. 压缩
# 使用 GZIP、Snappy 压缩后再存储

# 3. 异步删除
# 直接 DEL 可能阻塞
UNLINK key  # 非阻塞删除
# 或使用 lazyfree-lazy-eviction yes

# 4. 分批处理
# 大 List 拆分为多个小 List
LPUSH list:0 item1
LPUSH list:1 item2
```

---

## 六、常见场景

### 19. 秒杀场景设计

**问题：秒杀场景如何使用 Redis？**

**参考答案：**

```bash
# 方案 1：库存预扣（Redis 原子递减）
# 1. 预热库存
SET product:1001:stock 1000

# 2. 秒杀时扣减库存
# Lua 脚本保证原子性
local stock = redis.call('GET', KEYS[1])
if tonumber(stock) > 0 then
    redis.call('DECR', KEYS[1])
    return 1
else
    return 0
end

# 3. 如果成功，再下单
# 4. MQ 异步处理订单

# 方案 2：基于 ZSet 的秒杀
# 按时间戳排序
ZADD product:1001:queue timestamp user_id
ZCARD product:1001:queue

# 限量（比如只取前 1000）
zrange product:1001:queue 0 999

# 方案 3：分桶策略
# 将库存分到多个 key
SET product:1001:stock:0 100
SET product:1001:stock:1 100
# ...
# 请求随机选一个桶
```

**防止超卖：**
```bash
# Lua 脚本保证原子性
# 或使用 Redisson 分布式锁
```

---

### 20. 排行榜实现

**问题：如何用 Redis 实现排行榜？**

**参考答案：**

```bash
# 1. 添加分数
ZADD rank:sales 1000 user:1001
ZADD rank:sales 2000 user:1002

# 2. 获取 Top N
ZREVRANGE rank:sales 0 9 WITHSCORES

# 3. 获取用户排名
ZREVRANK rank:sales user:1001

# 4. 获取用户分数
ZSCORE rank:sales user:1001

# 5. 增加分数
ZINCRBY rank:sales 100 user:1001

# 6. 按分数范围查询
ZRANGE rank:sales 1000 2000 WITHSCORES

# 7. 并发排名（多个维度）
ZADD rank:total 3000 user:1001
ZADD rank:sales 1000 user:1001
ZADD rank:views 2000 user:1001

# 按总排名排序
# 总分 = 销售额 * 0.5 + 浏览量 * 0.5
```

---

### 21. 消息队列实现

**问题：如何用 Redis 实现消息队列？**

**参考答案：**

```bash
# 方案 1：List（简单队列）
# 生产者
LPUSH queue:order "订单1"

# 消费者
BRPOP queue:order 0  # 阻塞式

# 问题：
# - 不支持广播（多个消费者独立消费）
# - 消息可能丢失（消费者挂了）

# 方案 2：Pub/Sub（广播）
# 发布
PUBLISH channel:order "订单1"

# 订阅
SUBSCRIBE channel:order

# 问题：
# - 消息不持久化，离线消费者收不到
# - 不支持 ACK

# 方案 3：Stream（推荐，Redis 5.0+）
# 生产者
XADD stream:order * user_id 1001 product_id 2001

# 消费者（消费者组）
XGROUP CREATE stream:order group1 0  # 创建消费者组
XREADGROUP GROUP group1 consumer1 COUNT 1 STREAMS stream:order >

# ACK
XACK stream:order group1 消息ID

# 特点：
# - 支持消费者组
# - 消息持久化
# - 支持 ACK
# - 支持读取历史消息
```

---

### 22. 限流实现

**问题：如何用 Redis 实现限流？**

**参考答案：**

```bash
# 方案 1：固定窗口
INCR rate:user:1001
EXPIRE rate:user:1001 60
# 如果 > 100，拒绝

# 问题：临界问题（最后 1 秒 + 最初 1 秒 = 2 倍）

# 方案 2：滑动窗口（ZSet）
# 当前时间戳
local now = ARGV[1]
local window = 60000  # 60 秒

# 删除窗口外的记录
ZREMRANGEBYSCORE rate:user:1001 0 (now - window)

# 添加当前请求
ZADD rate:user:1001 now now

# 统计窗口内请求数
local count = ZCARD rate:user:1001)

# 设置过期时间
EXPIRE rate:user:1001 window

# 判断是否超限
return count > 100

# 方案 3：令牌桶（需要 Lua 脚本）
# 方案 4：漏桶（需要 Lua 脚本）
```

---

## 总结

Redis 面试重点：
- **数据结构**：5 种基础类型、使用场景、底层实现
- **持久化**：RDB vs AOF、混合持久化
- **高可用**：主从、Sentinel、Cluster
- **缓存问题**：穿透、击穿、雪崩、一致性
- **分布式锁**：SET NX、Redisson、Redlock
- **性能优化**：慢查询、大 key、内存优化
- **场景**：秒杀、排行榜、消息队列、限流
