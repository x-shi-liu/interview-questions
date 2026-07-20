# Elasticsearch 面试题

## 一、基础概念

### 1. Elasticsearch 核心概念

**问题：请说明 ES 的核心概念**

**参考答案：**

| 概念 | 说明 | 类比 |
| :--- | :--- | :--- |
| **Index（索引）** | 相似文档的集合 | MySQL 的 Database |
| **Type（类型）** | 索引中的逻辑分类 | MySQL 的 Table（已废弃，ES 7.x+） |
| **Document（文档）** | JSON 格式的数据 | MySQL 的一行记录 |
| **Field（字段）** | 文档中的属性 | MySQL 的一列 |
| **Node（节点）** | 运行 ES 的实例 | - |
| **Cluster（集群）** | 多个节点的集合 | - |
| **Shard（分片）** | 数据的分布 | - |
| **Replica（副本）** | 分片的备份 | - |

**示例：**
```json
// Index: ecommerce
// Document:
{
  "id": "1001",
  "name": "iPhone 15",
  "price": 7999,
  "category": "手机",
  "description": "苹果最新款手机"
}
```

---

### 2. 倒排索引原理（高频）

**问题：什么是倒排索引？如何实现全文检索？**

**参考答案：**

**正排索引 vs 倒排索引：**
```
正排索引：
ID → 内容
1 → "苹果手机"
2 → "华为手机"
3 → "小米手机"

倒排索引：
词项 → 文档列表
"苹果" → [1]
"手机" → [1, 2, 3]
"华为" → [2]
"小米" → [3]
```

**倒排索引结构：**
```
Term Dictionary（词项字典）：
- 排序的词项列表
- 支持 FST（Finite State Transducer）压缩

Term Index（词项索引）：
- 词项字典的索引
- 存储在内存中
- 指向 Term Dictionary 的位置

Posting List（倒排表）：
- 包含词项的文档 ID 列表
- 使用 Frame of Reference（FOR）压缩
- 支持 Skip List 加速查询
```

**查询流程：**
```
1. 分词："苹果 手机" → ["苹果", "手机"]

2. 查询倒排索引：
   "苹果" → [1]
   "手机" → [1, 2, 3]

3. 求交集：
   [1] ∩ [1, 2, 3] = [1]

4. 返回文档 1
```

---

### 3. 分词器

**问题：ES 分词器的组成是什么？**

**参考答案：**

**分词器三部分：**
```
Character Filter（字符过滤器）
    ↓
Tokenizer（分词器）
    ↓
Token Filter（词项过滤器）
```

**示例：**
```
原始文本："Hello, World! 123"

Character Filter：
- HTMLStripFilter：去除 HTML 标签
- MappingFilter：字符映射

Tokenizer：
- Standard Tokenizer
- Whitespace Tokenizer
- Pattern Tokenizer

结果：["Hello", "World", "123"]

Token Filter：
- Lowercase Filter：转小写
- Stop Filter：去除停用词（a, the, is）
- Synonym Filter：同义词
- Stemming Filter：词干提取

最终结果：["hello", "world", "123"]
```

**自定义分词器：**
```json
PUT /my_index
{
  "settings": {
    "analysis": {
      "analyzer": {
        "my_analyzer": {
          "type": "custom",
          "char_filter": ["html_strip"],
          "tokenizer": "standard",
          "filter": ["lowercase", "my_stop"]
        }
      },
      "filter": {
        "my_stop": {
          "type": "stop",
          "stopwords": ["的", "了", "是"]
        }
      }
    }
  }
}
```

**IK 分词器（中文）：**
```bash
# 安装
bin/elasticsearch-plugin install https://github.com/medcl/elasticsearch-analysis-ik/releases/download/v7.10.0/elasticsearch-analysis-ik-7.10.0.zip

# 使用
PUT /my_index
{
  "settings": {
    "analysis": {
      "analyzer": {
        "ik_max_word": {
          "type": "ik_max_word"
        },
        "ik_smart": {
          "type": "ik_smart"
        }
      }
    }
  }
}

# ik_max_word：最细粒度分词
# ik_smart：智能分词
```

---

## 二、查询与聚合

### 4. 查询语法（高频）

**问题：请说明常见的 ES 查询类型**

**参考答案：**

**查询上下文 vs 过滤上下文：**

| 类型 | 说明 | 是否计算得分 | 是否缓存 |
| :--- | :--- | :--- | :--- |
| **Query Context** | 相关性查询 | 是 | 部分 |
| **Filter Context** | 精确过滤 | 否 | 是 |

**常用查询：**

```json
// 1. match_all - 匹配所有
GET /products/_search
{
  "query": {
    "match_all": {}
  }
}

// 2. match - 全文检索（分词）
GET /products/_search
{
  "query": {
    "match": {
      "name": "苹果手机"
    }
  }
}

// 3. term - 精确匹配（不分词）
GET /products/_search
{
  "query": {
    "term": {
      "status": "1"
    }
  }
}

// 4. terms - 多值精确匹配
GET /products/_search
{
  "query": {
    "terms": {
      "category_id": [1, 2, 3]
    }
  }
}

// 5. range - 范围查询
GET /products/_search
{
  "query": {
    "range": {
      "price": {
        "gte": 1000,
        "lte": 5000
      }
    }
  }
}

// 6. bool - 布尔查询
GET /products/_search
{
  "query": {
    "bool": {
      "must": [         // 必须匹配
        { "match": { "name": "苹果" } }
      ],
      "should": [       // 应该匹配
        { "match": { "description": "手机" } }
      ],
      "must_not": [     // 必须不匹配
        { "term": { "status": "0" } }
      ],
      "filter": [       // 过滤（不计算得分）
        { "term": { "category_id": "1" } },
        { "range": { "price": { "gte": 1000 } } }
      ]
    }
  }
}

// 7. multi_match - 多字段查询
GET /products/_search
{
  "query": {
    "multi_match": {
      "query": "苹果手机",
      "fields": ["name^2", "description"],  // name 权重是 2 倍
      "type": "best_fields"
    }
  }
}

// 8. wildcard - 通配符（慎用）
GET /products/_search
{
  "query": {
    "wildcard": {
      "name": "*苹果*"
    }
  }
}
```

---

### 5. 聚合分析

**问题：如何使用 ES 进行聚合分析？**

**参考答案：**

**聚合类型：**

```json
// 1. metric 聚合（指标）
GET /orders/_search
{
  "size": 0,
  "aggs": {
    "avg_price": {
      "avg": {
        "field": "price"
      }
    },
    "max_price": {
      "max": {
        "field": "price"
      }
    },
    "stats": {
      "stats": {
        "field": "price"
      }
    },
    "cardinality": {
      "cardinality": {
        "field": "user_id"
      }
    }
  }
}

// 2. bucket 聚合（分组）
GET /orders/_search
{
  "size": 0,
  "aggs": {
    "by_category": {
      "terms": {
        "field": "category_id",
        "size": 10
      },
      "aggs": {
        "avg_price": {
          "avg": {
            "field": "price"
          }
        }
      }
    }
  }
}

// 3. date_histogram（时间直方图）
GET /orders/_search
{
  "size": 0,
  "aggs": {
    "sales_over_time": {
      "date_histogram": {
        "field": "create_time",
        "calendar_interval": "day"
      },
      "aggs": {
        "total_amount": {
          "sum": {
            "field": "amount"
          }
        }
      }
    }
  }
}

// 4. range 范围聚合
GET /products/_search
{
  "size": 0,
  "aggs": {
    "price_ranges": {
      "range": {
        "field": "price",
        "ranges": [
          { "to": 1000 },
          { "from": 1000, "to": 5000 },
          { "from": 5000 }
        ]
      }
    }
  }
}

// 5. 嵌套聚合
GET /orders/_search
{
  "size": 0,
  "aggs": {
    "by_date": {
      "date_histogram": {
        "field": "create_time",
        "calendar_interval": "day"
      },
      "aggs": {
        "by_category": {
          "terms": {
            "field": "category_id"
          },
          "aggs": {
            "avg_price": {
              "avg": {
                "field": "price"
              }
            }
          }
        }
      }
    }
  }
}
```

---

### 6. 分页与深度分页

**问题：ES 深度分页有什么问题？如何解决？**

**参考答案：**

**from + size 分页：**
```json
GET /products/_search
{
  "from": 10000,
  "size": 10,
  "query": {
    "match_all": {}
  }
}
```

**问题：**
```python
# 假设要查询第 1000 页（每页 10 条）
# from = 9990, size = 10

# ES 内部：
# - 每个分片查询 10000 条（9990 + 10）
# - 协调节点合并 10000 * 分片数 条
# - 取最后 10 条

# 问题：
# - 内存消耗大
# - from + size 不能超过 10000（默认限制）
# - 越往后越慢
```

**解决方案：**

```json
// 方案 1：Scroll（滚动查询）
GET /products/_search?scroll=1m
{
  "size": 1000,
  "query": {
    "match_all": {}
  }
}

// 返回 scroll_id，后续使用：
POST /_search/scroll
{
  "scroll": "1m",
  "scroll_id": "xxx"
}

// 问题：
// - 不适合实时查询
// - 占用服务器资源

// 方案 2：search_after（推荐）
GET /products/_search
{
  "size": 10,
  "query": {
    "match_all": {}
  },
  "sort": [
    { "id": "asc" }
  ]
}

// 第一次查询返回 sort 值：
// ["1001", "1002", ...]

// 第二次查询带上上次最后一个 sort 值：
GET /products/_search
{
  "size": 10,
  "query": {
    "match_all": {}
  },
  "search_after": [1000],
  "sort": [
    { "id": "asc" }
  ]
}

// 优势：
// - 无深度限制
// - 性能稳定
// - 适合实时查询

// 方案 3：游标 + 业务限制
// - 只允许查询前 100 页
// - 超过后提示使用筛选条件
```

---

## 三、架构原理

### 7. 分片与副本

**问题：ES 的分片和副本是如何工作的？**

**参考答案：**

**分片（Shard）：**
```
- 单个节点数据量有限，分片将数据分布到多个节点
- 分片数创建后不能修改（除非 Reindex）
- 默认 1 个主分片，1 个副本

# 创建索引时指定分片
PUT /my_index
{
  "settings": {
    "number_of_shards": 3,      // 主分片数
    "number_of_replicas": 1     // 副本数
  }
}
```

**分片路由：**
```
# 文档存储到哪个分片？
shard = hash(routing) % number_of_primary_shards

# routing 默认是 _id
# 可自定义：
PUT /my_index/doc/1?routing=user_id

# 优势：
# - 同一用户的文档在同一分片
# - 查询时只查询部分分片
```

**副本：**
```
- 主分片：处理写入请求
- 副本分片：处理读取请求，提供容灾

写入流程：
1. 请求到任意节点（协调节点）
2. 协调节点转发到主分片
3. 主分片写入成功
4. 并行复制到副本分片
5. 等待所有副本完成（可配置）
6. 返回成功
```

---

### 8. 集群架构与选主

**问题：ES 集群如何选举 Master？**

**参考答案：**

**节点角色：**

| 角色 | 说明 |
| :--- | :--- |
| **master-eligible** | 可被选为 Master 的节点 |
| **data** | 存储数据的节点 |
| **coordinating** | 协调节点（处理查询） |
| **ingest** | 预处理节点 |

**Master 选举：**
```
1. 节点启动，加入集群
2. 如果没有 Master，发起选举
3. 选择节点 ID 最小的节点作为 Master
4. 其他节点连接到新 Master

# 必须得到 quorum（多数）节点同意
discovery.zen.minimum_master_nodes = (master_eligible_nodes / 2) + 1

# 防止脑裂
# 例如：3 个 master-eligible 节点
# minimum_master_nodes = 2
# 网络分区时，只有 >=2 个节点的分区才能选举 Master
```

**脑裂问题：**
```
场景：
- 集群 3 个节点：A, B, C
- A 是 Master
- 网络故障：A 和 B,C 分离

# 如果没有 minimum_master_nodes 限制：
# A 认为自己是 Master
# B, C 选举出新 Master
# 两个 Master 并存（脑裂）

# 设置 minimum_master_nodes = 2：
# A 单独无法满足 quorum
# B, C 可以选举
# 避免脑裂
```

---

### 9. 写入流程

**问题：请描述 ES 的文档写入流程**

**参考答案：**

```
1. 客户端发送写入请求到任意节点（协调节点）

2. 协调节点根据 _id 计算 shard
   shard = hash(_id) % number_of_shards

3. 协调节点转发到主分片所在节点

4. 主分片节点：
   a. 写入 Translog（事务日志）
   b. 写入内存 buffer
   c. 生成 Segment

5. 主分片写入成功后，并行写入副本分片

6. 等待副本完成（可配置 wait_for_active_shards）

7. 返回成功

8. 后台：
   - Translog 持久化到磁盘（fsync）
   - buffer 刷新到磁盘（refresh）
   - Segment 合并（merge）
```

**近实时（NRT）：**
```
# 默认 1 秒刷新
index.refresh_interval = 1s

# 实时 Get：
# - 先查 Translog
# - 再查 Segment

# 实时性 vs 性能权衡：
# - 降低刷新间隔 → 更实时，但更频繁 I/O
# - 提高刷新间隔 → 性能更好，但延迟更高
```

---

### 10. 查询流程

**问题：ES 的查询流程是什么？**

**参考答案：**

**查询阶段（Query Phase）：**
```
1. 客户端发送查询到协调节点

2. 协调节点广播到所有主/副本分片

3. 每个分片：
   - 执行查询
   - 返回文档 ID 和得分
   - 默认返回 size + from 条

4. 协调节点合并结果
   - 排序
   - 取前 size 条

5. 返回客户端
```

**取回阶段（Fetch Phase）：**
```
1. 协调节点根据文档 ID 请求详细数据

2. 从各个分片获取完整文档

3. 合并返回客户端
```

**优化：**
```json
// 禁用取回阶段（只查 ID）
GET /products/_search
{
  "_source": false,
  "query": {
    "match_all": {}
  }
}

// 只查询需要的字段
GET /products/_search
{
  "_source": ["name", "price"],
  "query": {
    "match_all": {}
  }
}
```

---

## 四、性能优化

### 11. 索引设计

**问题：如何设计 ES 索引？**

**参考答案：**

**Mapping 设计：**

```json
PUT /products
{
  "mappings": {
    "properties": {
      "id": {
        "type": "keyword"
      },
      "name": {
        "type": "text",
        "analyzer": "ik_max_word",
        "search_analyzer": "ik_smart",
        "fields": {
          "keyword": {
            "type": "keyword",
            "ignore_above": 256
          }
        }
      },
      "description": {
        "type": "text",
        "analyzer": "ik_max_word"
      },
      "price": {
        "type": "integer"
      },
      "category_id": {
        "type": "integer"
      },
      "status": {
        "type": "byte"
      },
      "create_time": {
        "type": "date",
        "format": "yyyy-MM-dd HH:mm:ss"
      }
    }
  }
}
```

**最佳实践：**

```json
// 1. 不需要的字段不存储
"enabled": false

// 2. 不需要分词的字段用 keyword
// 3. 需要聚合/排序的字段用 keyword
// 4. 不需要搜索的字段设置 doc_values: false
// 5. 不需要计算得分的查询使用 filter

// 6. 分片数
// - 小索引：1-3 个分片
// - 大索引：根据数据量
// - 副本数：根据查询压力

// 7. 分词器选择
// - 中文：IK
// - 英文：Standard
// - 自定义：根据业务
```

---

### 12. 慢查询优化

**问题：如何定位和优化 ES 慢查询？**

**参考答案：**

**开启慢查询日志：**
```json
PUT /_cluster/settings
{
  "transient": {
    "indices.indexing.slowlog.threshold.index.warn": "10s",
    "indices.indexing.slowlog.threshold.index.info": "5s",
    "indices.search.slowlog.threshold.query.warn": "10s",
    "indices.search.slowlog.threshold.query.info": "5s"
  }
}
```

**常见慢查询原因：**

```json
// 1. wildcard 开头通配符
GET /products/_search
{
  "query": {
    "wildcard": {
      "name": "*苹果*"
    }
  }
}
// 优化：使用分词 + match

// 2. script 查询
GET /products/_search
{
  "query": {
    "script": {
      "script": {
        "source": "doc['price'].value > 1000"
      }
    }
  }
}
// 优化：使用 range

// 3. 大量 from
GET /products/_search
{
  "from": 10000,
  "size": 10
}
// 优化：使用 search_after

// 4. 聚合查询数据量过大
GET /products/_search
{
  "aggs": {
    "large_terms": {
      "terms": {
        "field": "name",
        "size": 10000
      }
    }
  }
}
// 优化：减少 size，或使用 composite 聚合

// 5. 获取所有字段
GET /products/_search
{
  "_source": true
}
// 优化：只查询需要的字段
```

---

### 13. 性能调优

**问题：ES 性能调优有哪些手段？**

**参考答案：**

**1. 硬件：**
```
- 内存：建议 16GB-64GB
  - 50% 给 ES JVM
  - 50% 给 OS 文件缓存

- 磁盘：SSD
- CPU：多核
```

**2. JVM：**
```bash
# heap size 设置不超过 31GB
# - XX:+UseCompressedOops 生效
ES_JAVA_OPTS="-Xms16g -Xmx16g"

# 使用 G1 GC
ES_JAVA_OPTS="-XX:+UseG1GC"
```

**3. 索引优化：**
```json
// 批量写入
POST /products/_bulk
{ "index": { "_index": "products", "_id": "1" } }
{ "name": "商品1", "price": 100 }
{ "index": { "_index": "products", "_id": "2" } }
{ "name": "商品2", "price": 200 }

// 禁用副本（写入时）
PUT /products/_settings
{
  "index": {
    "number_of_replicas": 0
  }
}

// 增加 refresh_interval
PUT /products/_settings
{
  "index": {
    "refresh_interval": "30s"
  }
}

// 批量完成后恢复
PUT /products/_settings
{
  "index": {
    "number_of_replicas": 1,
    "refresh_interval": "1s"
  }
}
```

**4. 查询优化：**
```json
// 使用 filter 代替 query（不需要得分）
GET /products/_search
{
  "query": {
    "bool": {
      "filter": [
        { "term": { "status": 1 } },
        { "range": { "price": { "gte": 1000 } } }
      ]
    }
  }
}

// 分页使用 search_after
GET /products/_search
{
  "size": 100,
  "query": { "match_all": {} },
  "sort": [{ "id": "asc" }],
  "search_after": [1000]
}

// 只查询需要的字段
GET /products/_search
{
  "_source": ["name", "price"],
  "query": { "match_all": {} }
}
```

---

## 五、常见场景

### 14. 日志系统

**问题：如何用 ES 构建日志系统？**

**参考答案：**

**架构：**
```
应用 → Filebeat/Logstash → Kafka → Logstash → ES → Kibana
```

**索引设计：**
```json
// 按日期分索引
PUT /logs-2024-06-24
{
  "mappings": {
    "properties": {
      "@timestamp": { "type": "date" },
      "level": { "type": "keyword" },
      "message": { "type": "text" },
      "service": { "type": "keyword" },
      "host": { "type": "keyword" }
    }
  }
}

// 使用索引模板
PUT /_template/logs_template
{
  "index_patterns": ["logs-*"],
  "settings": {
    "number_of_shards": 3,
    "number_of_replicas": 1,
    "refresh_interval": "5s"
  },
  "mappings": {
    "properties": {
      "@timestamp": { "type": "date" },
      "level": { "type": "keyword" }
    }
  }
}
```

**查询示例：**
```json
// 查询错误日志
GET /logs-*/_search
{
  "query": {
    "bool": {
      "must": [
        { "term": { "level": "ERROR" } },
        { "range": {
          "@timestamp": {
            "gte": "now-1h"
          }
        }}
      ]
    }
  },
  "aggs": {
    "by_service": {
      "terms": {
        "field": "service"
      }
    }
  }
}
```

---

### 15. 搜索建议

**问题：如何实现搜索建议（自动完成）？**

**参考答案：**

**Completion Suggester：**
```json
PUT /products
{
  "mappings": {
    "properties": {
      "name_suggest": {
        "type": "completion"
      },
      "name": {
        "type": "text"
      }
    }
  }
}

PUT /products/_doc/1
{
  "name": "iPhone 15 Pro Max",
  "name_suggest": [
    "iPhone",
    "iPhone 15",
    "iPhone 15 Pro"
  ]
}

// 查询
POST /products/_search
{
  "suggest": {
    "product_suggest": {
      "prefix": "ip",
      "completion": {
        "field": "name_suggest"
      }
    }
  }
}
```

---

### 16. 地理位置查询

**问题：如何使用 ES 进行地理位置查询？**

**参考答案：**

```json
PUT /shops
{
  "mappings": {
    "properties": {
      "location": {
        "type": "geo_point"
      },
      "name": {
        "type": "text"
      }
    }
  }
}

PUT /shops/_doc/1
{
  "name": "店铺1",
  "location": {
    "lat": 30.27,
    "lon": 120.15
  }
}

// 1. 距离查询
GET /shops/_search
{
  "query": {
    "bool": {
      "filter": {
        "geo_distance": {
          "distance": "1km",
          "location": {
            "lat": 30.27,
            "lon": 120.15
          }
        }
      }
    }
  }
}

// 2. 边界框查询
GET /shops/_search
{
  "query": {
    "geo_bounding_box": {
      "location": {
        "top_left": { "lat": 31, "lon": 120 },
        "bottom_right": { "lat": 30, "lon": 121 }
      }
    }
  }
}

// 3. 地理距离排序
GET /shops/_search
{
  "query": {
    "match_all": {}
  },
  "sort": [
    {
      "_geo_distance": {
        "location": {
          "lat": 30.27,
          "lon": 120.15
        },
        "order": "asc",
        "unit": "km"
      }
    }
  ]
}
```

---

## 六、踩坑点

### 17. Mapping 不可修改

**问题：为什么 ES 的字段类型不能修改？**

**参考答案：**

**原因：**
```
- ES 使用倒排索引
- 字段类型决定如何分词和建索引
- 修改类型需要重建整个索引
```

**解决方案：**

```bash
# 1. 使用别名无缝切换
# 创建新索引
PUT /products_v2

# 重新索引
POST /_reindex
{
  "source": { "index": "products_v1" },
  "dest": { "index": "products_v2" }
}

# 切换别名
POST /_aliases
{
  "actions": [
    { "remove": { "index": "products_v1", "alias": "products" } },
    { "add": { "index": "products_v2", "alias": "products" } }
  ]
}

# 2. 新字段使用 dynamic: false 或 strict
PUT /products/_mapping
{
  "dynamic": "strict"
}
```

---

### 18. 分词不一致

**问题：查询匹配不到预期的结果？**

**参考答案：**

**常见原因：**
```
- 索引时分词器和查询时分词器不一致
- 查询使用 term（不分词），但字段是 text 类型
```

**诊断：**

```json
// 查看分词结果
POST /products/_analyze
{
  "field": "name",
  "text": "苹果手机"
}

// 指定分词器分析
POST /_analyze
{
  "analyzer": "ik_max_word",
  "text": "苹果手机"
}
```

**解决：**
```json
// 确保索引和查询使用相同分词器
PUT /products
{
  "settings": {
    "analysis": {
      "analyzer": {
        "my_analyzer": {
          "type": "custom",
          "tokenizer": "standard",
          "filter": ["lowercase"]
        }
      }
    }
  },
  "mappings": {
    "properties": {
      "name": {
        "type": "text",
        "analyzer": "my_analyzer"
      }
    }
  }
}
```

---

### 19. 集群健康问题

**问题：ES 集群状态 Yellow 如何处理？**

**参考答案：**

**状态说明：**
```
- Green：所有主分片和副本分片都分配
- Yellow：所有主分片分配，但有副本未分配
- Red：有主分片未分配
```

**Yellow 常见原因：**
```bash
# 1. 单节点集群，副本数 > 0
# 解决：设置副本数为 0
PUT /_settings
{
  "index": {
    "number_of_replicas": 0
  }

# 2. 节点宕机
# 解决：修复节点或重新分配分片
POST /_cluster/reroute
{
  "commands": [
    {
      "allocate_stale_primary": {
        "index": "my_index",
        "shard": 0,
        "node": "node_name",
        "accept_data_loss": true
      }
    }
  ]
}

# 3. 磁盘空间不足
# 解决：清理数据或增加磁盘
```

---

## 总结

Elasticsearch 面试重点：
- **基础**：倒排索引、分词器、Mapping
- **查询**：match vs term、bool、聚合、分页
- **架构**：分片、副本、集群、选主
- **性能**：索引设计、慢查询优化、批量操作
- **场景**：日志系统、搜索建议、地理位置
- **实践**：Reindex、别名、分词诊断、集群健康
