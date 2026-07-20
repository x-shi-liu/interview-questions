# MyBatis 面试题

## 一、基础概念

### 1. MyBatis 核心组件

**问题：请说明 MyBatis 的核心组件**

**参考答案：**

| 组件 | 说明 | 作用 |
| :--- | :--- | :--- |
| **Configuration** | 全局配置 | 配置 MyBatis 行为 |
| **SqlSession** | 会话 | 执行 SQL、获取 Mapper |
| **Executor** | 执行器 | 执行 SQL 语句 |
| **StatementHandler** | 语句处理器 | 处理 SQL 语句 |
| **ParameterHandler** | 参数处理器 | 处理参数映射 |
| **ResultSetHandler** | 结果集处理器 | 处理结果集映射 |
| **TypeHandler** | 类型处理器 | Java 类型和 JDBC 类型转换 |
| **MapperProxy** | Mapper 代理 | 动态代理实现接口 |
| **MappedStatement** | 映射语句 | SQL 语句配置 |

**执行流程：**
```
请求 → SqlSession → Executor → StatementHandler → ParameterHandler
→ Database → ResultSetHandler → 结果
```

---

### 2. #{} 和 ${} 的区别

**问题：#{} 和 ${} 有什么区别？**

**参考答案：**

| 特性 | #{} | ${} |
| :--- | :--- | :--- |
| **参数绑定** | PreparedStatement | Statement |
| **SQL 注入** | 安全，防止注入 | 不安全，可能注入 |
| **参数类型** | 自动类型转换 | 纯字符串替换 |
| **使用场景** | 参数传递 | 表名、动态排序 |

**示例：**

```xml
<!-- #{} - 推荐，安全 -->
<select id="selectById" resultType="User">
    SELECT * FROM user WHERE id = #{id}
</select>
<!-- 执行：SELECT * FROM user WHERE id = ? -->

<!-- ${} - 危险，可能 SQL 注入 -->
<select id="selectById" resultType="User">
    SELECT * FROM user WHERE id = ${id}
</select>
<!-- 执行：SELECT * FROM user WHERE id = 1 -->

<!-- ${} 的正确使用场景 -->
<select id="selectAll" resultType="User">
    SELECT * FROM user ORDER BY ${columnName}
</select>

<!-- 动态表名 -->
<select id="selectFromTable" resultType="User">
    SELECT * FROM ${tableName}
</select>
```

**踩坑点：**
```java
// 错误示例 - SQL 注入风险
String columnName = request.getParameter("column");
List<User> users = mapper.selectAll(columnName);

// 攻击：column = "id; DROP TABLE user; --"
// 执行：SELECT * FROM user ORDER BY id; DROP TABLE user; --

// 正确做法：白名单
if (Arrays.asList("id", "name", "create_time").contains(columnName)) {
    List<User> users = mapper.selectAll(columnName);
}
```

---

### 3. resultMap 和 resultType

**问题：resultMap 和 resultType 有什么区别？**

**参考答案：**

| 特性 | resultType | resultMap |
| :--- | :--- | :--- |
| **映射规则** | 自动映射（同名字段） | 自定义映射 |
| **复杂度** | 简单 | 复杂（关联、嵌套） |
| **列名匹配** | 必须相同或驼峰 | 可以自定义 |
| **使用场景** | 简单查询 | 复杂查询、关联 |

**示例：**

```xml
<!-- resultType - 自动映射 -->
<select id="selectById" resultType="com.example.entity.User">
    SELECT id, user_name, email FROM user WHERE id = #{id}
</select>
<!-- user_name → userName（开启驼峰） -->

<!-- resultMap - 自定义映射 -->
<resultMap id="userMap" type="com.example.entity.User">
    <!-- 主键 -->
    <id property="id" column="id"/>

    <!-- 基本属性 -->
    <result property="userName" column="user_name"/>
    <result property="email" column="email"/>

    <!-- 一对一关联 -->
    <association property="department" javaType="com.example.entity.Department">
        <id property="id" column="dept_id"/>
        <result property="deptName" column="dept_name"/>
    </association>

    <!-- 一对多关联 -->
    <collection property="orders" ofType="com.example.entity.Order">
        <id property="id" column="order_id"/>
        <result property="orderNo" column="order_no"/>
    </collection>
</resultMap>

<select id="selectWithDetail" resultMap="userMap">
    SELECT
        u.id, u.user_name, u.email,
        d.id as dept_id, d.dept_name,
        o.id as order_id, o.order_no
    FROM user u
    LEFT JOIN department d ON u.dept_id = d.id
    LEFT JOIN order o ON u.id = o.user_id
    WHERE u.id = #{id}
</select>
```

---

### 4. 动态 SQL

**问题：请说明 MyBatis 的动态 SQL 标签**

**参考答案：**

**常用标签：**

| 标签 | 说明 | 示例 |
| :--- | :--- | :--- |
| **if** | 条件判断 | `<if test="name != null">` |
| **where** | 自动处理 WHERE 和 AND | `<where>` |
| **set** | 自动处理 SET 和逗号 | `<set>` |
| **trim** | 自定义前后缀 | `<trim prefix="WHERE" prefixOverrides="AND">` |
| **foreach** | 循环 | `<foreach item="id" collection="ids">` |
| **choose/when/otherwise** | 多分支选择 | 类似 switch |

**示例：**

```xml
<!-- 1. if -->
<select id="selectByCondition" resultType="User">
    SELECT * FROM user
    WHERE 1=1
    <if test="name != null and name != ''">
        AND user_name LIKE CONCAT('%', #{name}, '%')
    </if>
    <if test="age != null">
        AND age = #{age}
    </if>
    <if test="status != null">
        AND status = #{status}
    </if>
</select>

<!-- 2. where（自动处理第一个 AND） -->
<select id="selectByCondition" resultType="User">
    SELECT * FROM user
    <where>
        <if test="name != null and name != ''">
            AND user_name LIKE CONCAT('%', #{name}, '%')
        </if>
        <if test="age != null">
            AND age = #{age}
        </if>
    </where>
</select>

<!-- 3. set（自动处理逗号） -->
<update id="updateById">
    UPDATE user
    <set>
        <if test="userName != null">user_name = #{userName},</if>
        <if test="email != null">email = #{email},</if>
        <if test="age != null">age = #{age},</if>
        update_time = NOW()
    </set>
    WHERE id = #{id}
</update>

<!-- 4. trim（自定义前后缀） -->
<update id="updateById">
    UPDATE user
    <trim prefix="SET" suffixOverrides=",">
        <if test="userName != null">user_name = #{userName},</if>
        <if test="email != null">email = #{email},</if>
    </trim>
    WHERE id = #{id}
</update>

<!-- 5. foreach（批量插入） -->
<insert id="batchInsert">
    INSERT INTO user (user_name, email, age)
    VALUES
    <foreach collection="list" item="user" separator=",">
        (#{user.userName}, #{user.email}, #{user.age})
    </foreach>
</insert>

<!-- foreach（批量查询） -->
<select id="selectByIds" resultType="User">
    SELECT * FROM user
    WHERE id IN
    <foreach collection="array" item="id" open="(" separator="," close=")">
        #{id}
    </foreach>
</select>

<!-- 6. choose/when/otherwise -->
<select id="selectByCondition" resultType="User">
    SELECT * FROM user
    <where>
        <choose>
            <when test="name != null">
                user_name = #{name}
            </when>
            <when test="email != null">
                email = #{email}
            </when>
            <otherwise>
                status = 1
            </otherwise>
        </choose>
    </where>
</select>
```

---

## 二、高级特性

### 5. 缓存机制

**问题：MyBatis 的一级缓存和二级缓存有什么区别？**

**参考答案：**

| 特性 | 一级缓存 | 二级缓存 |
| :--- | :--- | :--- |
| **作用范围** | SqlSession | Namespace（Mapper） |
| **共享** | 不共享 | 跨 SqlSession 共享 |
| **默认** | 开启 | 关闭 |
| **存储** | 本地内存 | 本地或远程（Redis） |
| **失效** | update/commit | update/commit |

**一级缓存（Local Cache）：**
```
- 同一个 SqlSession 内，相同查询返回缓存结果
- 失效条件：
  - 执行 update/insert/delete
  - 调用 commit()
  - 缓存大小超过上限（默认 1024）
```

**二级缓存（Second Level Cache）：**
```xml
<!-- 1. 开启全局二级缓存 -->
<settings>
    <setting name="cacheEnabled" value="true"/>
</settings>

<!-- 2. Mapper 开启缓存 -->
<mapper namespace="com.example.mapper.UserMapper">
    <cache/>
    <!-- 或自定义 -->
    <cache
        eviction="LRU"
        flushInterval="600000"
        size="1024"
        readOnly="true"/>
</mapper>

<!-- 3. Statement 配置 -->
<select id="selectById" resultType="User" useCache="true">
    SELECT * FROM user WHERE id = #{id}
</select>
```

**缓存策略：**
```xml
<cache
    eviction="LRU"        <!-- LRU, FIFO, SOFT, WEAK -->
    flushInterval="60000" <!-- 刷新间隔（毫秒）-->
    size="1024"           <!-- 缓存大小 -->
    readOnly="true"       <!-- 只读 -->
/>
```

**踩坑点：**
```java
// 1. 多个 SqlSession 共享二级缓存
SqlSession session1 = sqlSessionFactory.openSession();
UserMapper mapper1 = session1.getMapper(UserMapper.class);
User user1 = mapper1.selectById(1);
session1.close();  // 缓存写入二级缓存

SqlSession session2 = sqlSessionFactory.openSession();
UserMapper mapper2 = session2.getMapper(UserMapper.class);
User user2 = mapper2.selectById(1);  // 从二级缓存读取

// 2. 更新操作清除缓存
mapper.updateUser(user);
session.commit();  // 清除缓存

// 3. 分布式环境使用 Redis
// RedisCache + RedisCacheConfiguration
```

---

### 6. 插件机制

**问题：MyBatis 插件如何实现？**

**参考答案：**

**插件原理：**
```
基于 JDK 动态代理
拦截 Executor/StatementHandler/ParameterHandler/ResultSetHandler
```

**拦截的 4 个对象：**

| 对象 | 可拦截的方法 | 说明 |
| :--- | :--- | :--- |
| **Executor** | update, query, flushStatements, commit, rollback | 执行器 |
| **StatementHandler** | prepare, parameterize, batch, update, query | 语句处理 |
| **ParameterHandler** | getParameterObject, setParameters | 参数处理 |
| **ResultSetHandler** | handleResultSets, handleOutputParameters | 结果集处理 |

**自定义插件示例：**

```java
@Intercepts({
    @Signature(
        type = Executor.class,
        method = "update",
        args = {MappedStatement.class, Object.class}
    )
})
public class SqlLoggerPlugin implements Interceptor {

    @Override
    public Object intercept(Invocation invocation) throws Throwable {
        MappedStatement ms = (MappedStatement) invocation.getArgs()[0];
        Object parameter = invocation.getArgs()[1];

        log.info("执行 SQL：{}，参数：{}", ms.getId(), parameter);

        long start = System.currentTimeMillis();
        Object result = invocation.proceed();
        long end = System.currentTimeMillis();

        log.info("SQL 执行耗时：{}ms", end - start);

        return result;
    }

    @Override
    public Object plugin(Object target) {
        return Plugin.wrap(target, this);
    }

    @Override
    public void setProperties(Properties properties) {
        // 读取配置
    }
}
```

**配置：**
```xml
<plugins>
    <plugin interceptor="com.example.plugin.SqlLoggerPlugin">
        <property name="timeout" value="10"/>
    </plugin>
</plugins>
```

**常用插件场景：**
```
1. SQL 日志记录
2. 慢查询统计
3. 分页
4. 数据权限
5. SQL 加密解密
```

---

### 7. Mapper 代理原理

**问题：MyBatis Mapper 接口是如何工作的？**

**参考答案：**

**工作原理：**
```
1. 解析 Mapper 接口
2. 为每个方法生成 MappedStatement
3. 创建 MapperProxy 代理对象
4. 调用方法时，代理对象执行对应 SQL
```

**MapperProxy 核心代码：**
```java
public class MapperProxy<T> implements InvocationHandler {
    private final SqlSession sqlSession;
    private final Map<Method, MapperMethod> methodCache;

    @Override
    public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
        if (Object.class.equals(method.getDeclaringClass())) {
            return method.invoke(this, args);
        }

        MapperMethod mapperMethod = cachedMapperMethod(method);
        return mapperMethod.execute(sqlSession, args);
    }
}
```

**流程：**
```
mapper.selectById(1)
    ↓
MapperProxy.invoke()
    ↓
MapperMethod.execute()
    ↓
sqlSession.selectOne()
    ↓
Executor.query()
    ↓
StatementHandler.query()
    ↓
PreparedStatement.executeQuery()
    ↓
ResultSetHandler.handleResultSets()
    ↓
返回结果
```

---

## 三、与 Spring 集成

### 8. SqlSession 和 Mapper

**问题：SqlSession 和 Mapper 的生命周期？**

**参考答案：**

| 对象 | 生命周期 | 说明 |
| :--- | :--- | :--- |
| **SqlSessionFactory** | 应用级别 | 单例 |
| **SqlSession** | 请求级别 | 每次请求创建，用完关闭 |
| **Mapper** | 请求级别 | 与 SqlSession 同生命周期 |

**Spring 集成：**
```java
// 1. SqlSessionFactoryBean
@Bean
public SqlSessionFactory sqlSessionFactory(DataSource dataSource) throws Exception {
    SqlSessionFactoryBean factoryBean = new SqlSessionFactoryBean();
    factoryBean.setDataSource(dataSource);
    factoryBean.setMapperLocations(new PathMatchingResourcePatternResolver()
        .getResources("classpath:mapper/*.xml"));
    factoryBean.setTypeAliasesPackage("com.example.entity");
    return factoryBean.getObject();
}

// 2. MapperScannerConfigurer
@Bean
public MapperScannerConfigurer mapperScannerConfigurer() {
    MapperScannerConfigurer configurer = new MapperScannerConfigurer();
    configurer.setBasePackage("com.example.mapper");
    configurer.setSqlSessionFactoryBeanName("sqlSessionFactory");
    return configurer;
}

// 3. 自动注入
@Service
public class UserService {
    @Autowired
    private UserMapper userMapper;  // Spring 自动创建代理对象

    public User getById(Long id) {
        return userMapper.selectById(id);
    }
}
```

**事务管理：**
```java
// 1. 配置事务管理器
@Bean
public PlatformTransactionManager transactionManager(DataSource dataSource) {
    return new DataSourceTransactionManager(dataSource);
}

// 2. 使用事务
@Service
public class UserService {
    @Transactional
    public void createUser(User user) {
        userMapper.insert(user);
        // 其他操作
    }
}

// 3. MyBatis 自动参与 Spring 事务
// - 使用同一个 SqlSession
// - commit/rollback 由 Spring 控制
```

---

### 9. 事务传播

**问题：MyBatis 如何与 Spring 事务集成？**

**参考答案：**

**集成机制：**
```
1. Spring 事务开启时，创建 SqlSession
2. 同一事务内，共享 SqlSession
3. 事务提交/回滚时，SqlSession 关闭
```

**问题示例：**
```java
// 错误示例 - SqlSession 不共享
@Service
public class UserService {
    @Autowired
    private UserMapper userMapper;

    @Autowired
    private OrderMapper orderMapper;

    @Transactional
    public void createUserAndOrder() {
        userMapper.insert(user);   // SqlSession 1
        orderMapper.insert(order); // SqlSession 2（错误！）

        // Spring-MyBatis 集成后，同一事务内共享 SqlSession
    }
}
```

**正确配置：**
```xml
<!-- MyBatis 配置 -->
<settings>
    <!-- 本地缓存（事务内共享）-->
    <setting name="localCacheScope" value="SESSION"/>
</settings>
```

---

## 四、常见场景

### 10. 批量操作

**问题：MyBatis 如何实现批量插入/更新？**

**参考答案：**

**批量插入：**
```xml
<!-- 方式 1：foreach -->
<insert id="batchInsert">
    INSERT INTO user (user_name, email, age)
    VALUES
    <foreach collection="list" item="user" separator=",">
        (#{user.userName}, #{user.email}, #{user.age})
    </foreach>
</insert>

<!-- 方式 2：BATCH Executor（推荐） -->
```

```java
// 使用 BATCH Executor
@Service
public class UserService {
    @Autowired
    private SqlSessionFactory sqlSessionFactory;

    public void batchInsert(List<User> users) {
        try (SqlSession sqlSession = sqlSessionFactory.openSession(ExecutorType.BATCH)) {
            UserMapper mapper = sqlSession.getMapper(UserMapper.class);
            for (User user : users) {
                mapper.insert(user);
            }
            sqlSession.commit();  // 批量提交
        }
    }
}
```

**批量更新：**
```xml
<!-- 方式 1：foreach -->
<update id="batchUpdate">
    <foreach collection="list" item="user" separator=";">
        UPDATE user SET
        user_name = #{user.userName},
        email = #{user.email}
        WHERE id = #{user.id}
    </foreach>
</update>

<!-- 方式 2：CASE WHEN（更高效）-->
<update id="batchUpdate">
    UPDATE user
    <trim prefix="SET" suffixOverrides=",">
        <trim prefix="user_name = CASE" suffix="END,">
            <foreach collection="list" item="user">
                WHEN id = #{user.id} THEN #{user.userName}
            </foreach>
        </trim>
        <trim prefix="email = CASE" suffix="END,">
            <foreach collection="list" item="user">
                WHEN id = #{user.id} THEN #{user.email}
            </foreach>
        </trim>
    </trim>
    WHERE id IN
    <foreach collection="list" item="user" open="(" separator="," close=")">
        #{user.id}
    </foreach>
</update>
```

---

### 11. 分页插件

**问题：如何实现 MyBatis 分页？**

**参考答案：**

**PageHelper 插件（推荐）：**

```xml
<!-- 1. 引入依赖 -->
<dependency>
    <groupId>com.github.pagehelper</groupId>
    <artifactId>pagehelper-spring-boot-starter</artifactId>
    <version>2.0.0</version>
</dependency>

<!-- 2. 配置 -->
pagehelper:
  helper-dialect: mysql
  reasonable: true  # 参数合理化
  support-methods-arguments: true
```

```java
// 3. 使用
@Service
public class UserService {
    public PageInfo<User> page(int pageNum, int pageSize) {
        PageHelper.startPage(pageNum, pageSize);
        List<User> users = userMapper.selectAll();
        return new PageInfo<>(users);
    }
}

// 4. 查询总数
PageInfo<User> pageInfo = userService.page(1, 10);
long total = pageInfo.getTotal();
List<User> list = pageInfo.getList();
```

**自定义分页：**
```java
// 1. Mapper
public interface UserMapper {
    List<User> selectByPage(@Param("offset") int offset, @Param("limit") int limit);
    Long countByPage();
}

// 2. XML
<select id="selectByPage" resultType="User">
    SELECT * FROM user LIMIT #{offset}, #{limit}
</select>

<select id="countByPage" resultType="long">
    SELECT COUNT(*) FROM user
</select>

// 3. Service
public PageResult<User> page(int pageNum, int pageSize) {
    int offset = (pageNum - 1) * pageSize;
    List<User> list = userMapper.selectByPage(offset, pageSize);
    long total = userMapper.countByPage();

    return new PageResult<>(list, total, pageNum, pageSize);
}
```

---

### 12. 逻辑删除

**问题：如何实现 MyBatis 逻辑删除？**

**参考答案：**

**方案 1：拦截器**

```java
@Intercepts({
    @Signature(type = Executor.class, method = "update", args = {MappedStatement.class, Object.class})
})
public class LogicalDeleteInterceptor implements Interceptor {

    @Override
    public Object intercept(Invocation invocation) throws Throwable {
        MappedStatement ms = (MappedStatement) invocation.getArgs()[0];

        // 判断是否是删除操作
        if (ms.getId().endsWith(".delete")) {
            // 改为更新
            return logicalDelete(invocation);
        }

        return invocation.proceed();
    }

    private Object logicalDelete(Invocation invocation) {
        // 将 DELETE 改为 UPDATE SET deleted = 1
    }
}
```

**方案 2：BaseMapper（推荐）**

```java
// 1. 定义 BaseMapper
public interface BaseMapper<T> {
    int insert(T entity);

    int updateById(T entity);

    int deleteById(Long id);      // 逻辑删除

    int deleteByIdReal(Long id);  // 真实删除

    T selectById(Long id);
}

// 2. 实现
public abstract class BaseMapperImpl<T> implements BaseMapper<T> {
    @Override
    public int deleteById(Long id) {
        // UPDATE table SET deleted = 1, deleted_time = NOW() WHERE id = ?
    }
}

// 3. 查询过滤
// 自动添加 WHERE deleted = 0
```

---

## 五、踩坑点

### 13. N+1 查询问题

**问题：MyBatis N+1 查询如何优化？**

**参考答案：**

**问题场景：**
```java
// 查询 10 个用户，每个用户查 10 个订单
// 总查询：1（用户） + 10（订单）= 11 次
List<User> users = userMapper.selectWithOrders();
```

**解决方案：**

**方案 1：嵌套结果（推荐）**
```xml
<resultMap id="userWithOrders" type="User">
    <id property="id" column="user_id"/>
    <result property="userName" column="user_name"/>
    <collection property="orders" ofType="Order">
        <id property="id" column="order_id"/>
        <result property="orderNo" column="order_no"/>
    </collection>
</resultMap>

<select id="selectWithOrders" resultMap="userWithOrders">
    SELECT
        u.id as user_id, u.user_name,
        o.id as order_id, o.order_no
    FROM user u
    LEFT JOIN order o ON u.id = o.user_id
    WHERE u.id IN
    <foreach collection="list" item="id" open="(" separator="," close=")">
        #{id}
    </foreach>
</select>

// 一次查询完成
```

**方案 2：批量查询 + 手动组装**
```java
// 1. 查询用户
List<User> users = userMapper.selectByIds(userIds);

// 2. 批量查询订单
List<Order> orders = orderMapper.selectByUserIds(userIds);

// 3. 组装
Map<Long, List<Order>> orderMap = orders.stream()
    .collect(Collectors.groupingBy(Order::getUserId));

users.forEach(user -> user.setOrders(orderMap.get(user.getId())));
```

---

### 14. 乐观锁实现

**问题：如何用 MyBatis 实现乐观锁？**

**参考答案：**

**方案 1：版本号**
```java
@Data
public class User {
    private Long id;
    private String userName;
    private Integer version;  // 版本号
}
```

```xml
<update id="updateById">
    UPDATE user
    SET
        user_name = #{userName},
        version = version + 1
    WHERE id = #{id}
    AND version = #{version}
</update>
```

```java
// Service
public void updateUser(User user) {
    int updated = userMapper.updateById(user);
    if (updated == 0) {
        throw new OptimisticLockException("数据已被修改，请重试");
    }
}
```

**方案 2：更新时间**
```java
<update id="updateById">
    UPDATE user
    SET
        user_name = #{userName},
        update_time = NOW()
    WHERE id = #{id}
    AND update_time = #{updateTime}
</update>
```

---

### 15. 动态表名

**问题：如何实现动态表名？**

**参考答案：**

**方案 1：${} 参数**
```xml
<select id="selectFromTable" resultType="User">
    SELECT * FROM ${tableName}
    WHERE id = #{id}
</select>
```

```java
// 注意 SQL 注入风险
List<String> allowedTables = Arrays.asList("user", "user_history");
if (!allowedTables.contains(tableName)) {
    throw new IllegalArgumentException("非法表名");
}
List<User> users = mapper.selectFromTable(tableName, id);
```

**方案 2：拦截器**
```java
@Intercepts({
    @Signature(type = StatementHandler.class, method = "prepare", args = {Connection.class, Integer.class})
})
public class TableInterceptor implements Interceptor {

    @Override
    public Object intercept(Invocation invocation) throws Throwable {
        StatementHandler handler = (StatementHandler) invocation.getTarget();
        BoundSql boundSql = handler.getBoundSql();
        String sql = boundSql.getSql();

        // 动态替换表名
        String newSql = sql.replace("#{table}", getCurrentTable());

        // 修改 SQL
        Field field = boundSql.getClass().getDeclaredField("sql");
        field.setAccessible(true);
        field.set(boundSql, newSql);

        return invocation.proceed();
    }
}
```

---

## 总结

MyBatis 面试重点：
- **基础**：#{} vs ${}、resultMap vs resultType、动态 SQL
- **原理**：缓存、插件、Mapper 代理
- **集成**：SqlSession 生命周期、Spring 事务
- **实践**：批量操作、分页、逻辑删除
- **优化**：N+1 查询、乐观锁、动态表名
- **踩坑**：SQL 注入、缓存失效、批量性能
