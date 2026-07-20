# MySQL 面试题

## 一、索引原理（高频）

### 1. 索引的数据结构

**问题：为什么 MySQL 使用 B+ 树而不是 B 树或 Hash？**

**参考答案：**

**B+ 树 vs B 树：**

| 特性 | B 树 | B+ 树 |
| :--- | :--- | :--- |
| 节点存储 | 数据 + 索引 | 只有索引，数据都在叶子节点 |
| 叶子节点 | 独立 | 通过链表连接 |
| 查询效率 | 不稳定 | 稳定（都在叶子节点） |
| 范围查询 | 需要中序遍历 | 直接遍历叶子链表 |
| 磁盘 IO | 较多 | 较少（节点更大，高度更低） |

**B+ 树优势：**
1. **更少的磁盘 IO**：非叶子节点不存数据，可以存储更多索引，树更矮
2. **范围查询效率高**：叶子节点有序链表连接，范围查询直接遍历
3. **查询性能稳定**：所有查询都走到叶子节点

**Hash 索引：**
- 只支持等值查询（=、IN），不支持范围查询
- 哈希冲突时性能下降
- Memory 引擎支持，InnoDB 支持自适应 Hash

```sql
-- 适合 Hash 索引
SELECT * FROM user WHERE email = 'test@example.com';

-- 不适合 Hash 索引
SELECT * FROM user WHERE age > 18;
SELECT * FROM user WHERE name LIKE '张%';
```

---

### 2. 聚簇索引与非聚簇索引

**问题：聚簇索引和非聚簇索引有什么区别？**

**参考答案：**

**聚簇索引：**
- 数据文件本身就是索引文件
- 一张表只能有一个聚簇索引（通常是主键）
- InnoDB 的聚簇索引就是主键索引

**非聚簇索引（辅助索引）：**
- 索引文件和数据文件分离
- 叶子节点存储的是主键值，需要回表查询

**MySQL 引擎对比：**

| 特性 | InnoDB | MyISAM |
| :--- | :--- | :--- |
| 索引类型 | 聚簇索引 | 非聚簇索引 |
| 主键 | 必须有 | 可以没有 |
| 外键 | 支持 | 不支持 |
| 事务 | 支持 | 不支持 |
| 行锁 | 支持 | 只支持表锁 |

**回表查询示例：**
```sql
-- 假设有索引：idx_name(name)
SELECT * FROM user WHERE name = '张三';

-- 查询过程：
-- 1. 在 idx_name 中找到 name = '张三' 的记录，得到主键 id = 100
-- 2. 在聚簇索引（主键索引）中找到 id = 100 的完整记录
-- 这个过程叫回表
```

**覆盖索引（避免回表）：**
```sql
-- 假设有索引：idx_name_age(name, age)
SELECT id, name, age FROM user WHERE name = '张三';

-- 索引已包含查询的所有字段，不需要回表，这就是覆盖索引
```

---

### 3. 联合索引及最左前缀原则

**问题：什么是联合索引？什么是最左前缀原则？**

**参考答案：**

**联合索引：**
```sql
-- 创建联合索引
CREATE INDEX idx_name_age_phone ON user(name, age, phone);
```

**索引树结构：**
```
                    [张三, 20]
                   /           \
        [李四, 18]             [王五, 25]
        /       \              /        \
   [张三,19,x] [张三,21,y] [张三,22,z] [张三,23,w]
```

**最左前缀原则：**
- 联合索引按照索引定义的顺序排序
- 查询必须从左边开始匹配

```sql
-- 假设索引：idx(a, b, c)

-- 能命中索引
WHERE a = 1                    -- 命中 a
WHERE a = 1 AND b = 2         -- 命中 a, b
WHERE a = 1 AND b = 2 AND c = 3  -- 命中 a, b, c
WHERE a = 1 AND c = 3          -- 命中 a（c 只能用于过滤）

-- 不能命中索引
WHERE b = 2                    -- 不满足最左前缀
WHERE c = 3                    -- 不满足最左前缀
WHERE b = 2 AND c = 3          -- 不满足最左前缀
```

**范围查询后的索引失效：**
```sql
-- 索引：idx(a, b, c)

-- a 用了索引，b 用于范围，c 不走索引
WHERE a = 1 AND b > 2 AND c = 3

-- 等价于：
-- 1. 用 a = 1 定位
-- 2. 用 b > 2 范围扫描
-- 3. c 字段在范围查询后，不再使用索引
```

**最佳实践：**
```sql
-- 建索引时考虑查询频率和区分度
-- 高区分度字段放在前面

-- 错误示例
CREATE INDEX idx_gender_age ON user(gender, age);
-- gender 只有 2 个值，区分度低

-- 正确示例
CREATE INDEX idx_name_gender ON user(name, gender);
-- name 区分度高
```

---

### 4. 索引失效场景（高频）

**问题：哪些情况下索引会失效？**

**参考答案：**

```sql
-- 1. 使用函数或表达式
SELECT * FROM user WHERE YEAR(create_time) = 2024;
-- 失效 - 在索引字段上使用函数

-- 解决
SELECT * FROM user WHERE create_time >= '2024-01-01' AND create_time < '2025-01-01';

-- 2. 隐式类型转换
SELECT * FROM user WHERE phone = 13800138000;
-- 失效 - phone 是 VARCHAR，但传入数字

-- 解决
SELECT * FROM user WHERE phone = '13800138000';

-- 3. LIKE 左模糊
SELECT * FROM user WHERE name LIKE '%三';
-- 失效 - % 在左边

-- 可以使用
SELECT * FROM user WHERE name LIKE '张%';

-- 4. OR 连接（条件列都有索引才能用）
SELECT * FROM user WHERE name = '张三' OR age = 20;
-- 如果 name 有索引，age 没有索引，则失效

-- 解决
SELECT * FROM user WHERE name = '张三'
UNION
SELECT * FROM user WHERE age = 20;

-- 5. != 或 <>
SELECT * FROM user WHERE age != 20;
-- 失效 - 不等于不走索引

-- 6. IS NULL 或 IS NOT NULL
SELECT * FROM user WHERE age IS NULL;
-- 取决于优化器，可能不走索引

-- 7. 范围查询后的字段
-- 索引 idx(a, b, c)
SELECT * FROM t WHERE a = 1 AND b > 2 AND c = 3;
-- c 不走索引

-- 8. 违反最左前缀
SELECT * FROM t WHERE b = 1 AND c = 2;
-- 索引 idx(a, b, c) - a 缺失，不走索引
```

---

### 5. 索引设计原则

**问题：索引设计的最佳实践是什么？**

**参考答案：**

**基本原则：**
1. **为高频查询条件建索引**
2. **区分度高的字段优先**
3. **覆盖索引优于回表**
4. **不要过度索引**

**示例：**
```sql
-- 1. 查询频率高的字段
-- 假设经常按 name 查询
CREATE INDEX idx_name ON user(name);

-- 2. 区分度计算
SELECT COUNT(DISTINCT name) / COUNT(*) FROM user;
-- 结果越接近 1，区分度越高，越适合建索引

-- 3. 联合索引顺序
-- 考虑查询频率和区分度
-- 索引：idx(name, age) 或 idx(age, name)？

-- 查询 1：WHERE name = '张三' AND age = 20
-- 查询 2：WHERE name = '张三'
-- 查询 3：WHERE age = 20

-- 建索引：idx(name, age)
-- 查询 1 和 2 可以用索引，查询 3 不行
```

**冗余索引检查：**
```sql
-- 检查冗余索引
-- idx(a, b) 和 idx(a) - idx(a) 是冗余的
SHOW INDEX FROM user;

-- 删除冗余索引
ALTER TABLE user DROP INDEX idx_name;
```

**踩坑点：**
```sql
-- 1. 字符集影响索引长度
-- UTF8MB4 每个字符占 4 字节，索引前缀限制
CREATE INDEX idx_content ON article(content(100));

-- 2. 更新频繁的列不适合建索引
-- 状态字段频繁更新，建索引影响性能

-- 3. 小表不需要索引
-- 数据量 < 1000，全表扫描更快
```

---

## 二、事务与锁

### 6. ACID 特性

**问题：什么是 ACID？MySQL 如何保证？**

**参考答案：**

| 特性 | 说明 | MySQL 实现 |
| :--- | :--- | :--- |
| **原子性（A）** | 要么全成功，要么全失败 | Undo Log（回滚日志） |
| **一致性（C）** | 数据始终一致 | 事务本身保证 + 恢复机制 |
| **隔离性（I）** | 事务间互不影响 | MVCC + 锁机制 |
| **持久性（D）** | 提交后永久保存 | Redo Log（重做日志） |

**Undo Log 和 Redo Log：**
```
Undo Log：
- 记录数据修改前的值
- 用于回滚和 MVCC
- 存储在系统表空间

Redo Log：
- 记录数据修改后的值
- 用于崩溃恢复
- 循环写，固定大小
```

---

### 7. 事务隔离级别

**问题：MySQL 的 4 种隔离级别及对应的问题**

**参考答案：**

| 隔离级别 | 脏读 | 不可重复读 | 幻读 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| READ UNCOMMITTED | 可能 | 可能 | 可能 | 几乎不用 |
| READ COMMITTED（RC） | 不可能 | 可能 | 可能 | Oracle 默认 |
| REPEATABLE READ（RR） | 不可能 | 不可能 | 可能 | MySQL 默认 |
| SERIALIZABLE | 不可能 | 不可能 | 不可能 | 性能差，几乎不用 |

**对应的问题：**
```sql
-- 脏读：读取未提交的数据
-- 事务 A：UPDATE user SET age = 20 WHERE id = 1;
-- 事务 B：SELECT age FROM user WHERE id = 1;  -- 读到 20
-- 事务 A：ROLLBACK;
-- 事务 B：读到的数据是脏数据

-- 不可重复读：同一条记录两次读取不同
-- 事务 A：SELECT age FROM user WHERE id = 1;  -- 18
-- 事务 B：UPDATE user SET age = 20 WHERE id = 1; COMMIT;
-- 事务 A：SELECT age FROM user WHERE id = 1;  -- 20（与上次不同）

-- 幻读：范围查询两次结果数量不同
-- 事务 A：SELECT * FROM user WHERE age > 18;  -- 10 条
-- 事务 B：INSERT INTO user VALUES(..., 20); COMMIT;
-- 事务 A：SELECT * FROM user WHERE age > 18;  -- 11 条（多了 1 条）
```

**MVCC（多版本并发控制）如何解决：**
```
- Read View：事务启动时创建视图
- Undo Log：通过 Undo Log 构建历史版本
- RC 级别：每次 SELECT 都创建新 Read View
- RR 级别：第一次 SELECT 创建 Read View，之后复用

因此：
- RC：可以看到其他事务已提交的修改
- RR：只能看到事务启动前已提交的数据
```

---

### 8. 锁机制

**问题：MySQL 有哪些锁？行锁是如何实现的？**

**参考答案：**

**锁分类：**
```
按粒度：
- 全局锁：LOCK TABLES ... READ/WRITE
- 表级锁：MDL（元数据锁）、表锁
- 行级锁：记录锁、间隙锁、临键锁

按类型：
- 共享锁（S）：读锁
- 排他锁（X）：写锁

按算法：
- 记录锁：锁定单条记录
- 间隙锁：锁定间隙，防止幻读
- 临键锁（Next-Key）：记录锁 + 间隙锁
```

**行锁实现：**
```sql
-- InnoDB 行锁通过索引实现
-- 1. 精确匹配（记录锁）
SELECT * FROM user WHERE id = 1 FOR UPDATE;
-- 锁定 id = 1 的记录

-- 2. 范围查询（临键锁）
SELECT * FROM user WHERE id > 1 AND id < 10 FOR UPDATE;
-- 锁定 (1, 10] 的间隙和记录

-- 3. 不走索引（升级为表锁）
SELECT * FROM user WHERE name = '张三' FOR UPDATE;
-- 如果 name 没有索引，升级为表锁！
```

**间隙锁（Gap Lock）：**
```sql
-- RR 级别下，间隙锁防止幻读
-- 假设 id 有 1, 5, 10

SELECT * FROM user WHERE id > 5 AND id < 10 FOR UPDATE;
-- 锁定间隙 (5, 10)

-- 插入会被阻塞
INSERT INTO user VALUES(7, 'test');  -- 阻塞
INSERT INTO user VALUES(11, 'test'); -- 不阻塞，在范围外
```

**锁兼容性：**

| 锁类型 | IS | IX | S | X |
| :--- | :--- | :--- | :--- | :--- |
| IS | 兼容 | 兼容 | 兼容 | 冲突 |
| IX | 兼容 | 兼容 | 冲突 | 冲突 |
| S | 兼容 | 冲突 | 兼容 | 冲突 |
| X | 冲突 | 冲突 | 冲突 | 冲突 |

---

### 9. 死锁及解决

**问题：什么是死锁？如何排查和避免？**

**参考答案：**

**死锁示例：**
```sql
-- 事务 A
BEGIN;
UPDATE user SET age = 20 WHERE id = 1;  -- 锁定 id=1
-- 等待 id=2
UPDATE user SET age = 20 WHERE id = 2;

-- 事务 B
BEGIN;
UPDATE user SET age = 20 WHERE id = 2;  -- 锁定 id=2
-- 等待 id=1
UPDATE user SET age = 20 WHERE id = 1;

-- 结果：相互等待，死锁！
```

**排查死锁：**
```sql
-- 查看最近一次死锁
SHOW ENGINE INNODB STATUS;

-- 输出包含：
-- LATEST DETECTED DEADLOCK
-- 涉及的事务、锁定的记录、等待的锁
```

**解决策略：**
```sql
-- 1. 设置锁等待超时
SET innodb_lock_wait_timeout = 50;  -- 50 秒

-- 2. 设置死锁检测开关
SET innodb_deadlock_detect = ON;  -- 开启（默认）
SET innodb_deadlock_detect = OFF; -- 关闭（依赖锁超时）

-- 3. 应用层避免
-- ① 按固定顺序访问表
-- ② 一次性获取所有锁
-- ③ 使用乐观锁（版本号）
```

**乐观锁示例：**
```sql
-- 表设计
CREATE TABLE user (
    id INT PRIMARY KEY,
    name VARCHAR(50),
    version INT DEFAULT 0  -- 版本号
);

-- 更新
UPDATE user
SET name = '新名字', version = version + 1
WHERE id = 1 AND version = 5;  -- 检查版本号

-- 检查影响行数
-- 如果为 0，说明版本号已变，需要重试
```

---

## 三、SQL 优化

### 10. EXPLAIN 执行计划（高频）

**问题：请说明 EXPLAIN 的各个字段含义**

**参考答案：**

```sql
EXPLAIN SELECT * FROM user WHERE name = '张三';

-- 输出：
+----+-------------+-------+------+---------------+----------+---------+-------+------+----------+-------+
| id | select_type | table | type | possible_keys | key      | key_len | ref   | rows | filtered | Extra |
+----+-------------+-------+------+---------------+----------+---------+-------+------+----------+-------+
```

**字段说明：**
- **id**：查询序列号，越大越先执行
- **select_type**：
  - SIMPLE：简单查询
  - PRIMARY：外层查询
  - SUBQUERY：子查询
  - DERIVED：派生表（FROM 子查询）

- **type**（重要）：访问类型
  | 类型 | 说明 | 性能 |
  |------|------|------|
  | ALL | 全表扫描 | 最差 |
  | index | 全索引扫描 | 差 |
  | range | 范围扫描 | 中等 |
  | ref | 非唯一索引查找 | 较好 |
  | eq_ref | 唯一索引查找 | 好 |
  | const | 主键或唯一索引 | 最好 |

- **possible_keys**：可能使用的索引
- **key**：实际使用的索引
- **key_len**：使用索引的字节数
- **ref**：索引比较的列
- **rows**：预估扫描行数
- **filtered**：过滤条件的百分比
- **Extra**（重要）：
  - Using index：覆盖索引，很好
  - Using filesort：文件排序，需要优化
  - Using temporary：使用临时表，需要优化
  - Using index condition：索引下推
  - Using where：使用 WHERE 过滤

**示例分析：**
```sql
-- 全表扫描
EXPLAIN SELECT * FROM user WHERE age > 20;
-- type: ALL, Extra: Using where

-- 覆盖索引
EXPLAIN SELECT id, name FROM user WHERE name = '张三';
-- type: ref, Extra: Using index

-- 需要优化
EXPLAIN SELECT * FROM user ORDER BY age;
-- Extra: Using filesort

-- 添加索引后
CREATE INDEX idx_age ON user(age);
EXPLAIN SELECT * FROM user ORDER BY age;
-- Extra: Using index
```

---

### 11. 慢查询优化

**问题：如何定位和优化慢查询？**

**参考答案：**

**1. 开启慢查询日志：**
```sql
-- 查看配置
SHOW VARIABLES LIKE 'slow_query%';

-- 开启慢查询
SET GLOBAL slow_query_log = ON;
SET GLOBAL long_query_time = 1;  -- 超过 1 秒记录

-- 或配置文件
[mysqld]
slow_query_log = ON
long_query_time = 1
slow_query_log_file = /var/log/mysql/slow.log
```

**2. 分析慢查询日志：**
```bash
# mysqldumpslow 工具
mysqldumpslow -s t -t 10 /var/log/mysql/slow.log

# -s: 排序方式（t=时间, c=次数, l=锁时间）
# -t: 显示前 N 条
```

**3. 常见优化场景：**

```sql
-- 场景 1：索引失效
SELECT * FROM user WHERE YEAR(create_time) = 2024;
-- 优化：改为范围查询
SELECT * FROM user
WHERE create_time >= '2024-01-01' AND create_time < '2025-01-01';

-- 场景 2：SELECT *
SELECT * FROM user WHERE name = '张三';
-- 优化：只查询需要的字段
SELECT id, name, age FROM user WHERE name = '张三';

-- 场景 3：大表 JOIN
SELECT * FROM order o JOIN user u ON o.user_id = u.id;
-- 优化：
-- ① 小表驱动大表
-- ② 确保 JOIN 字段有索引
-- ③ 分页查询

-- 场景 4：子查询
SELECT * FROM user WHERE id IN (SELECT user_id FROM order WHERE amount > 100);
-- 优化：改为 JOIN
SELECT u.* FROM user u
JOIN order o ON u.id = o.user_id
WHERE o.amount > 100;

-- 场景 5：OR 条件
SELECT * FROM user WHERE name = '张三' OR age = 20;
-- 优化：使用 UNION
SELECT * FROM user WHERE name = '张三'
UNION
SELECT * FROM user WHERE age = 20;

-- 场景 6：LIKE 模糊查询
SELECT * FROM user WHERE name LIKE '%三%';
-- 优化：
-- ① 使用 Elasticsearch
-- ② 使用全文索引
-- ③ 改为前缀查询（如果可以）
```

---

### 12. 分页优化

**问题：深分页如何优化？**

**参考答案：**

**传统分页问题：**
```sql
-- 越往后越慢
SELECT * FROM user ORDER BY id LIMIT 1000000, 10;
-- 问题：需要扫描 1000010 条记录

-- EXPLAIN
-- rows: 1000010
```

**优化方案 1：使用上次的最大 ID**
```sql
-- 使用游标分页
SELECT * FROM user WHERE id > 1000000 ORDER BY id LIMIT 10;

-- 复杂条件
SELECT * FROM user
WHERE id > 1000000 AND status = 1
ORDER BY id LIMIT 10;

-- 需要复合索引：idx_status_id(status, id)
```

**优化方案 2：延迟关联**
```sql
-- 先查主键，再 JOIN
SELECT u.* FROM user u
JOIN (SELECT id FROM user ORDER BY id LIMIT 1000000, 10) tmp
ON u.id = tmp.id;

-- 减少回表次数
```

**优化方案 3：使用 ES**
```sql
-- 大数据量、多条件查询
-- 使用 Elasticsearch 进行分页
-- 再从 MySQL 批量查询完整数据

-- 1. ES 查询 ID
-- 2. MySQL WHERE id IN (...)
```

---

### 13. COUNT 优化

**问题：COUNT(*) 性能如何优化？**

**参考答案：**

**COUNT 不同写法：**
```sql
-- 性能：COUNT(*) ≈ COUNT(1) > COUNT(主键) > COUNT(字段)

-- InnoDB 中：
COUNT(*)  -- 优化最好
COUNT(1)  -- 与 COUNT(*) 相同
COUNT(id)  -- 需要读取主键
COUNT(name)  -- 需要读取字段，不允许 NULL
```

**COUNT 慢的原因：**
- InnoDB 不存储精确的行数
- 需要全表扫描

**优化方案：**

```sql
-- 方案 1：维护计数表
CREATE TABLE table_counter (
    table_name VARCHAR(50) PRIMARY KEY,
    row_count INT DEFAULT 0
);

-- 插入、删除时更新
-- 优点：查询快
-- 缺点：维护成本，可能不一致

-- 方案 2：使用 Redis
-- 查询 Redis 获取近似值
-- 通过 MQ 异步更新

-- 方案 3：估算
EXPLAIN SELECT * FROM user;
-- rows 字段是估算值

-- 方案 4：精确计数 + 缓存
-- 1. 精确查询（全表扫描）
-- 2. 缓存结果（5 分钟）
```

---

## 四、架构设计

### 14. 主从复制

**问题：MySQL 主从复制原理是什么？**

**参考答案：**

**复制原理：**
```
1. Master 更新数据写入 Binlog
2. Slave 的 IO 线程读取 Master 的 Binlog
3. IO 线程写入 Relay Log（中继日志）
4. Slave 的 SQL 线程读取 Relay Log 并执行
```

**Binlog 格式：**

| 格式 | 说明 | 优缺点 |
| :--- | :--- | :--- |
| STATEMENT | 记录 SQL 语句 | 日志小，但可能不一致 |
| ROW | 记录每一行变化 | 日志大，但精确 |
| MIXED | 混合模式 | 自动选择 |

**配置：**
```ini
# Master 配置
[mysqld]
server-id = 1
log-bin = mysql-bin
binlog-format = ROW

# Slave 配置
[mysqld]
server-id = 2
relay-log = mysql-relay-bin
read-only = ON
```

**主从延迟问题：**
```sql
-- 原因：从库同步需要时间
-- 解决方案：

-- 1. 读写分离
-- 写主库，读从库（可能读到旧数据）
-- 对于需要强一致的场景，读主库

-- 2. 延迟监控
SHOW SLAVE STATUS;
-- Seconds_Behind_Master: 延迟秒数

-- 3. 并行复制
-- 从库并行执行 Relay Log
slave_parallel_workers = 4

-- 4. GTID 模式
-- 全局事务 ID，更容易定位
```

---

### 15. 分库分表

**问题：什么情况下需要分库分表？如何实现？**

**参考答案：**

**何时分库分表：**
- 单表数据量超过 1000 万
- 单库数据量超过 5000 万
- QPS 超过数据库承载能力

**分库分表策略：**

| 策略 | 说明 | 示例 |
| :--- | :--- | :--- |
| **水平分表** | 按行拆分，结构相同 | user_0, user_1, ... |
| **水平分库** | 按行拆分，分布在不同库 | db0.user, db1.user, ... |
| **垂直分表** | 按字段拆分 | user_base, user_ext |
| **垂直分库** | 按业务拆分 | user 库, order 库 |

**ShardingSphere 配置：**
```yaml
spring:
  shardingsphere:
    datasource:
      names: ds0,ds1
      ds0:
        type: com.zaxxer.hikari.HikariDataSource
        jdbc-url: jdbc:mysql://localhost:3306/db0
      ds1:
        type: com.zaxxer.hikari.HikariDataSource
        jdbc-url: jdbc:mysql://localhost:3306/db1

    rules:
      sharding:
        tables:
          user:
            actual-data-nodes: ds$->{0..1}.user_$->{0..1}
            table-strategy:
              standard:
                sharding-column: id
                sharding-algorithm-name: table-mod
            database-strategy:
              standard:
                sharding-column: id
                sharding-algorithm-name: db-mod

        sharding-algorithms:
          table-mod:
            type: MOD
            props:
              sharding-count: 2
          db-mod:
            type: MOD
            props:
              sharding-count: 2
```

**分片算法：**
```java
// 取模分片
long shardId = id % 2;
String tableName = "user_" + shardId;

// 范围分片
String tableName = "user_" + (id / 10000);

// 一致性 Hash（解决数据迁移）
```

**注意事项：**
- 分片键选择（查询必须带分片键）
- 分布式 ID（雪花算法）
- 跨分片 JOIN（避免，或应用层聚合）
- 分布式事务

---

## 五、常见问题

### 16. 如何查看和优化索引

**问题：实际项目中如何诊断索引问题？**

**参考答案：**

```sql
-- 1. 查看索引
SHOW INDEX FROM user;

-- 2. 查看索引使用情况
-- performance_schema（MySQL 5.7+）
SELECT * FROM performance_schema.table_io_waits_summary_by_index_usage
WHERE OBJECT_SCHEMA = 'your_db';

-- 3. 查看未使用的索引
SELECT * FROM performance_schema.table_io_waits_summary_by_index_usage
WHERE OBJECT_SCHEMA = 'your_db'
AND INDEX_NAME IS NOT NULL
AND COUNT_STAR = 0;  -- 从未使用

-- 4. 查看索引大小
SELECT
    database_name,
    table_name,
    index_name,
    ROUND(stat_value * @@innodb_page_size / 1024 / 1024, 2) AS size_mb
FROM mysql.innodb_index_stats
WHERE stat_name = 'size'
AND database_name = 'your_db';

-- 5. 分析表
ANALYZE TABLE user;  -- 更新统计信息
```

---

### 17. 千万级数据优化实践

**问题：千万级数据的查询优化方案**

**参考答案：**

**1. 读写分离**
```
- 1 主 2 从
- 写主库，读从库
- 中间件：ProxySQL, MaxScale
```

**2. 分库分表**
```sql
-- 按用户 ID 分片
-- 确保查询带分片键

-- 禁止查询
SELECT * FROM user WHERE name = '张三';  -- 无分片键
-- 优化：引入 ES 或搜索引擎
```

**3. 冷热数据分离**
```sql
-- 热数据：3 个月内
-- 冷数据：3 个月外，归档到历史表

user（热数据）
user_history（冷数据）

-- 定时归档
INSERT INTO user_history SELECT * FROM user WHERE create_time < DATE_SUB(NOW(), INTERVAL 3 MONTH);
DELETE FROM user WHERE create_time < DATE_SUB(NOW(), INTERVAL 3 MONTH);
```

**4. 覆盖索引**
```sql
-- 查询尽量使用覆盖索引，避免回表

-- 创建索引
CREATE INDEX idx_name_age_phone ON user(name, age, phone);

-- 查询
SELECT name, age, phone FROM user WHERE name = '张三';
-- 覆盖索引，不回表
```

**5. 批量操作**
```sql
-- 错误：单条插入
INSERT INTO user VALUES(...);  -- 循环 1000 次

-- 正确：批量插入
INSERT INTO user VALUES
(...),
(...),
(...);  -- 一次插入

-- 使用 LOAD DATA 更快
LOAD DATA INFILE '/tmp/user.csv' INTO TABLE user;
```

---

### 18. 大表 ALTER TABLE 操作

**问题：大表修改结构（如添加字段）怎么做？**

**参考答案：**

**直接 ALTER TABLE 的问题：**
- 锁表，影响业务
- 耗时可能很长

**方案 1：pt-online-schema-change（Percona 工具）**
```bash
# 原理：
# 1. 创建空的新表（带新结构）
# 2. 在旧表上创建触发器
# 3. 复制数据到新表
# 4. 原子重命名

pt-online-schema-change \
  --alter="ADD COLUMN phone VARCHAR(20)" \
  D=your_db,t=user \
  --execute
```

**方案 2：gh-ost（GitHub 工具）**
```bash
# 无触发器，基于 binlog
gh-ost \
  --max-load=Threads_running=25 \
  --critical-load=Threads_running=1000 \
  --chunk-size=1000 \
  --throttle-control-replicas \
  --database=your_db \
  --table=user \
  --alter="ADD COLUMN phone VARCHAR(20)" \
  --execute
```

**方案 3：手动迁移**
```sql
-- 1. 创建新表
CREATE TABLE user_new LIKE user;
ALTER TABLE user_new ADD COLUMN phone VARCHAR(20);

-- 2. 复制历史数据（分批）
INSERT INTO user_new SELECT * FROM user WHERE id BETWEEN 1 AND 100000;
-- ...

-- 3. 双写（新+旧）
-- 应用层同时写新旧表

-- 4. 数据校验
-- SELECT COUNT(*) FROM user WHERE id NOT IN (SELECT id FROM user_new);

-- 5. 切换
-- ① 停止写入
-- ② 补齐差异
-- ③ 重命名（原子操作）
RENAME TABLE user TO user_old, user_new TO user;
```

---

## 总结

MySQL 面试重点：
- **索引**：B+ 树原理、聚簇索引、联合索引、最左前缀、索引失效
- **事务**：ACID、隔离级别、MVCC、锁机制
- **优化**：EXPLAIN、慢查询、分页、COUNT
- **架构**：主从复制、分库分表
- **实践**：索引设计、大表操作、性能优化
