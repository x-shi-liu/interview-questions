# Spring / SpringBoot 面试题

## 一、Spring 核心概念

### 1. IOC 和 AOP

**问题：请解释 IOC 和 AOP 的概念和实现原理**

**参考答案：**

**IOC（控制反转）：**
- 传统方式：程序主动创建对象
- IOC：对象的创建和管理交给 Spring 容器
- DI（依赖注入）：IOC 的实现方式

**示例对比：**
```java
// 传统方式
public class UserService {
    private UserDao userDao = new UserDao(); // 硬编码依赖
}

// IOC 方式
@Service
public class UserService {
    @Autowired
    private UserDao userDao; // 容器注入
}
```

**AOP（面向切面编程）：**
- 将横切关注点（日志、事务、权限）与业务逻辑分离
- 通过动态代理实现

**AOP 实现方式：**

| 代理方式 | 实现技术 | 代理对象 | 适用场景 |
| :--- | :--- | :--- | :--- |
| JDK 动态代理 | 反射 | 实现接口的类 | 有接口 |
| CGLIB 代理 | 字节码生成 | 继承的子类 | 无接口 |

**AOP 核心概念：**
```java
@Aspect
@Component
public class LoggingAspect {

    // 切点（Pointcut）：定义在哪里应用切面
    @Pointcut("execution(* com.example.service.*.*(..))")
    public void serviceLayer() {}

    // 前置通知（Before）
    @Before("serviceLayer()")
    public void beforeMethod(JoinPoint joinPoint) {
        System.out.println("执行前：" + joinPoint.getSignature());
    }

    // 后置通知（After）
    @After("serviceLayer()")
    public void afterMethod() {
        System.out.println("执行后");
    }

    // 返回通知（AfterReturning）
    @AfterReturning(pointcut = "serviceLayer()", returning = "result")
    public void afterReturning(Object result) {
        System.out.println("返回结果：" + result);
    }

    // 异常通知（AfterThrowing）
    @AfterThrowing(pointcut = "serviceLayer()", throwing = "exception")
    public void afterThrowing(Exception exception) {
        System.out.println("抛出异常：" + exception.getMessage());
    }

    // 环绕通知（Around）
    @Around("serviceLayer()")
    public Object aroundMethod(ProceedingJoinPoint joinPoint) throws Throwable {
        long start = System.currentTimeMillis();
        Object result = joinPoint.proceed(); // 执行目标方法
        long end = System.currentTimeMillis();
        System.out.println("执行时间：" + (end - start) + "ms");
        return result;
    }
}
```

---

### 2. Bean 的生命周期（高频）

**问题：请详细说明 Spring Bean 的生命周期**

**参考答案：**

**完整生命周期：**
```
1. 实例化（Instantiation）
   - 创建 Bean 实例（构造方法）

2. 属性赋值（Population）
   - 注入依赖（@Autowired、setter）

3. 初始化（Initialization）
   a. 处理 Aware 接口
      - BeanNameAware
      - BeanFactoryAware
      - ApplicationContextAware

   b. BeanPostProcessor - Before
      - postProcessBeforeInitialization()

   c. 调用初始化方法
      - @PostConstruct
      - InitializingBean.afterPropertiesSet()
      - init-method

   d. BeanPostProcessor - After
      - postProcessAfterInitialization()

4. 使用（Usage）
   - Bean 可以被使用

5. 销毁（Destruction）
   - @PreDestroy
   - DisposableBean.destroy()
   - destroy-method
```

**代码示例：**
```java
@Component
public class LifeCycleBean implements BeanNameAware, InitializingBean, DisposableBean {

    @PostConstruct
    public void postConstruct() {
        System.out.println("1. @PostConstruct");
    }

    @Override
    public void setBeanName(String name) {
        System.out.println("2. BeanNameAware");
    }

    @Override
    public void afterPropertiesSet() {
        System.out.println("3. InitializingBean");
    }

    @PreDestroy
    public void preDestroy() {
        System.out.println("4. @PreDestroy");
    }

    @Override
    public void destroy() {
        System.out.println("5. DisposableBean");
    }
}
```

---

### 3. Bean 的作用域

**问题：Spring Bean 有哪些作用域？**

**参考答案：**

| 作用域 | 说明 | 使用场景 |
| :--- | :--- | :--- |
| **singleton**（默认） | 容器中只有一个实例 | 无状态服务、工具类 |
| **prototype** | 每次获取创建新实例 | 有状态对象 |
| **request** | 每个 HTTP 请求一个实例 | Web 应用 |
| **session** | 每个 HTTP Session 一个实例 | 用户会话数据 |
| **application** | ServletContext 生命周期 | 全局共享数据 |

**示例：**
```java
@Scope("prototype")
@Component
public class PrototypeBean {
    // 每次获取都是新实例
}

// 注意：prototype Bean 不会调用销毁方法，需要手动释放资源
```

**踩坑点：**
- singleton Bean 注入 prototype Bean 时，prototype 会退化成 singleton
- 解决：使用 ObjectFactory 或 @Lookup 注解
- request/session 作用域只能在 Web 环境使用

---

### 4. Bean 的循环依赖

**问题：什么是循环依赖？Spring 如何解决？**

**参考答案：**

**循环依赖示例：**
```java
@Component
public class A {
    @Autowired
    private B b;
}

@Component
public class B {
    @Autowired
    private A a;
}
```

**Spring 解决三级缓存机制：**
```
一级缓存（singletonObjects）：存储完全初始化的 Bean
二级缓存（earlySingletonObjects）：存储提前暴露的 Bean（未完成初始化）
三级缓存（singletonFactories）：存储 Bean 的工厂，用于生成提前暴露的代理对象

流程：
1. 创建 A，放入三级缓存
2. 注入 B 时，发现依赖 A
3. 从三级缓存获取 A 的工厂，生成早期对象，放入二级缓存
4. B 完成初始化，放入一级缓存
5. A 获取到 B，完成初始化，放入一级缓存
```

**无法解决的循环依赖：**
- **构造器循环依赖**：实例化时就循环依赖，无法提前暴露
- **@Async 导致的循环依赖**：需要提前创建代理对象

**解决方案：**
```java
// 方案 1：使用 @Lazy 延迟注入
@Component
public class A {
    @Autowired
    @Lazy
    private B b;
}

// 方案 2：使用 setter 注入（不使用构造器注入）
@Component
public class A {
    private B b;
    @Autowired
    public void setB(B b) {
        this.b = b;
    }
}

// 方案 3：重构设计，消除循环依赖
```

---

## 二、Spring 事务

### 5. @Transactional 原理与失效场景（高频）

**问题：@Transactional 什么情况下会失效？**

**参考答案：**

**事务原理：**
- 基于 AOP，通过代理对象拦截方法调用
- 开启事务 → 执行方法 → 提交/回滚

**常见失效场景：**

```java
// 1. 方法不是 public
@Transactional
private void method1() {} // 失效 - Spring AOP 只代理 public 方法

// 2. 方法内部调用 - this 调用不经过代理
@Service
public class OrderService {
    @Transactional
    public void createOrder() {
        this.saveOrder(); // 失效 - this 指向原对象，不是代理对象
    }

    @Transactional
    public void saveOrder() {}
}

// 解决：注入自己或使用 AopContext
@Service
public class OrderService {
    @Autowired
    private OrderService self; // 注入代理对象

    public void createOrder() {
        self.saveOrder(); // 生效
    }
}

// 3. 异常被吞掉
@Transactional
public void method1() {
    try {
        // 抛出异常
    } catch (Exception e) {
        // 吞掉异常，事务不会回滚
    }
}

// 4. 异常类型不对 - 默认只回滚 RuntimeException
@Transactional
public void method1() throws IOException {
    // 抛出 checked 异常，不会回滚
}

// 解决：指定回滚异常
@Transactional(rollbackFor = Exception.class)
public void method1() throws IOException {}

// 5. 类没有被 Spring 管理
public class OrderService {
    @Transactional
    public void createOrder() {} // 失效 - 类没有被 @Service 等注解标注
}

// 6. 数据库引擎不支持
// MySQL 的 MyISAM 引擎不支持事务
```

**@Transactional 参数说明：**
```java
@Transactional(
    propagation = Propagation.REQUIRED, // 传播行为
    isolation = Isolation.READ_COMMITTED, // 隔离级别
    timeout = 30, // 超时时间（秒）
    readOnly = false, // 是否只读
    rollbackFor = Exception.class, // 回滚异常
    noRollbackFor = IllegalArgumentException.class // 不回滚异常
)
```

---

### 6. 事务传播机制

**问题：请说明 7 种事务传播机制**

**参考答案：**

| 传播行为 | 说明 | 使用场景 |
| :--- | :--- | :--- |
| **REQUIRED**（默认） | 有则加入，无则创建 | 大多数业务场景 |
| **REQUIRES_NEW** | 总是创建新事务 | 需要独立提交的场景 |
| **NESTED** | 嵌套事务，外层回滚可回滚内层 | 有条件的嵌套操作 |
| **SUPPORTS** | 有则加入，无则非事务执行 | 查询操作 |
| **NOT_SUPPORTED** | 总是非事务执行 | 不需要事务的操作 |
| **MANDATORY** | 必须在事务中运行，否则抛异常 | 强制事务要求 |
| **NEVER** | 不能在事务中运行，否则抛异常 | 禁止事务的场景 |

**示例对比：**
```java
@Service
public class OuterService {

    @Autowired
    private InnerService innerService;

    @Transactional
    public void outerMethod() {
        // 事务 A 开启
        innerService.required();      // 加入事务 A
        innerService.requiresNew();   // 挂起 A，创建事务 B，B 提交后恢复 A
        innerService.nested();        // 嵌套事务，依赖 A

        throw new RuntimeException(); // A 回滚
    }
}

@Service
public class InnerService {

    @Transactional(propagation = Propagation.REQUIRED)
    public void required() {} // 随外层一起回滚

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void requiresNew() {} // 独立提交，不随外层回滚

    @Transactional(propagation = Propagation.NESTED)
    public void nested() {} // 嵌套事务，随外层回滚
}
```

**NESTED vs REQUIRES_NEW：**
- NESTED：外层回滚时，内层也回滚（除非内层已提交）
- REQUIRES_NEW：完全独立，外层不影响内层

---

### 7. 事务隔离级别

**问题：请说明 Spring 的 5 种事务隔离级别**

**参考答案：**

| 隔离级别 | 脏读 | 不可重复读 | 幻读 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| **DEFAULT** | - | - | - | 使用数据库默认级别（MySQL: REPEATABLE_READ） |
| **READ_UNCOMMITTED** | 可能 | 可能 | 可能 | 读取未提交数据（几乎不用） |
| **READ_COMMITTED** | 不可能 | 可能 | 可能 | 只读已提交（Oracle 默认） |
| **REPEATABLE_READ** | 不可能 | 不可能 | 可能 | 可重复读（MySQL 默认） |
| **SERIALIZABLE** | 不可能 | 不可能 | 不可能 | 串行化（性能差） |

**配置方式：**
```java
@Transactional(isolation = Isolation.READ_COMMITTED)
```

**常见问题：**
- 脏读：读取未提交的数据，回滚后数据不存在
- 不可重复读：同一条记录两次读取结果不同
- 幻读：范围查询两次，结果数量不同

---

## 三、SpringBoot

### 8. SpringBoot 自动装配原理（高频）

**问题：SpringBoot 自动装配是如何实现的？**

**参考答案：**

**核心注解：**
```java
@SpringBootApplication
// 等价于：
@SpringBootConfiguration  // 配置类
@EnableAutoConfiguration  // 启用自动装配
@ComponentScan             // 组件扫描
```

**自动装配流程：**
```
1. @EnableAutoConfiguration
   ↓
2. 导入 AutoConfigurationImportSelector
   ↓
3. 加载 META-INF/spring.factories（JDK 2.x 以前）
   或 META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports（JDK 3.x+）
   ↓
4. 根据 @Conditional 注解判断是否装配
   ↓
5. 注册符合条件的 Bean
```

**条件装配注解：**
```java
@ConditionalOnClass(RedisTemplate.class)  // 类路径存在
@ConditionalOnMissingBean(RedisTemplate.class)  // 容器中不存在
@ConditionalOnProperty(name = "cache.enabled", havingValue = "true")  // 配置属性
@ConditionalOnExpression("${cache.type == 'redis'}")  // SpEL 表达式
```

**自定义自动装配：**
```java
// 1. 创建配置类
@Configuration
@ConditionalOnProperty(name = "custom.enabled", havingValue = "true")
public class CustomAutoConfiguration {

    @Bean
    public CustomService customService() {
        return new CustomService();
    }
}

// 2. 创建文件
// resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports
// 内容：
// com.example.config.CustomAutoConfiguration
```

---

### 9. SpringBoot 启动流程

**问题：请描述 SpringBoot 的启动流程**

**参考答案：**

**启动流程：**
```java
public static void main(String[] args) {
    SpringApplication.run(Application.class, args);
}

// 内部流程：
1. 创建 SpringApplication
   - 推断 Web 应用类型（SERVLET/REACTIVE/NONE）
   - 加载 ApplicationContextInitializer
   - 加载 ApplicationListener

2. 运行 SpringApplication
   a. 创建 ApplicationContext
   b. 准备 Environment（环境）
      - 加载配置文件（application.properties/yml）
      - 加载系统环境变量
   c. 刷新 ApplicationContext
      - 执行 BeanDefinitionRegistryPostProcessor
      - 注册 Bean
      - 完成 Bean 初始化
   d. 调用 Runner
      - ApplicationRunner
      - CommandLineRunner

3. 启动完成
```

**常用启动钩子：**
```java
// 环境准备完成后
@Component
public class EnvironmentPostProcessorExample implements EnvironmentPostProcessor {
    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        // 修改环境变量
    }
}

// 容器刷新后
@Component
public class BeanDefinitionRegistryPostProcessorExample implements BeanDefinitionRegistryPostProcessor {
    @Override
    public void postProcessBeanDefinitionRegistry(BeanDefinitionRegistry registry) {
        // 动态注册 Bean
    }
}

// 启动完成后
@Component
public class ApplicationRunnerExample implements ApplicationRunner {
    @Override
    public void run(ApplicationArguments args) {
        // 执行初始化逻辑，如数据预热
    }
}
```

---

## 四、Spring MVC

### 10. SpringMVC 请求处理流程（高频）

**问题：请描述 SpringMVC 处理请求的完整流程**

**参考答案：**

**核心组件：**
- **DispatcherServlet**：前端控制器
- **HandlerMapping**：请求映射到处理器
- **HandlerAdapter**：处理器适配器
- **ViewResolver**：视图解析器

**处理流程：**
```
1. 请求到达 DispatcherServlet

2. HandlerMapping 查找处理器（Handler）
   - @RequestMapping
   - @GetMapping
   - 路径匹配

3. HandlerAdapter 执行处理器
   - 参数解析（@RequestParam、@PathVariable、@RequestBody）
   - 执行 Controller 方法
   - 返回值处理

4. 处理返回值
   - @ResponseBody → HTTP 响应体
   - String → 视图名称
   - ModelAndView → 视图+模型

5. ViewResolver 解析视图（如 Thymeleaf）

6. 渲染视图，返回响应
```

**代码示例：**
```java
@RestController
@RequestMapping("/api/users")
public class UserController {

    @GetMapping("/{id}")
    public Result<User> getById(@PathVariable Long id) {
        // 1. 参数解析（从路径变量获取 id）
        User user = userService.getById(id);
        // 2. 方法执行
        return Result.ok(user);
        // 3. 返回值处理（JSON 序列化）
    }
}
```

---

### 11. 常用注解

| 注解 | 说明 | 示例 |
|------|------|------|
| @RestController | 组合 @Controller + @ResponseBody，返回 JSON | 类级别 |
| @RequestMapping | 请求映射 | 类/方法 |
| @GetMapping | GET 请求映射 | 方法 |
| @PostMapping | POST 请求映射 | 方法 |
| @PutMapping | PUT 请求映射 | 方法 |
| @DeleteMapping | DELETE 请求映射 | 方法 |
| @PathVariable | 路径变量 | /users/{id} |
| @RequestParam | 请求参数 | ?name=xx |
| @RequestBody | 请求体（JSON） | POST 请求体 |
| @RequestHeader | 请求头 | @RequestHeader("Authorization") |
| @CookieValue | Cookie 值 | @CookieValue("JSESSIONID") |
| @SessionAttribute | Session 属性 | - |
| @ModelAttribute | 模型属性 | - |
| @Valid | 参数校验 | 配合 Validation 使用 |

**参数校验：**
```java
@PostMapping("/users")
public Result<User> create(@Valid @RequestBody UserCreateRequest request) {
    // @Valid 触发校验
    // 校验失败抛出 MethodArgumentNotValidException
}

public class UserCreateRequest {
    @NotBlank(message = "用户名不能为空")
    private String username;

    @Email(message = "邮箱格式不正确")
    private String email;

    @Min(value = 18, message = "年龄必须大于18")
    private Integer age;
}
```

---

## 五、Spring Security

### 12. Spring Security 认证授权流程

**问题：请说明 Spring Security 的工作原理**

**参考答案：**

**核心概念：**
- **Authentication**：认证信息（用户名、密码、权限）
- **SecurityContext**：安全上下文，存储 Authentication
- **SecurityContextHolder**：持有 SecurityContext

**过滤器链：**
```
请求 → SecurityFilterChain → DispatcherServlet

核心过滤器：
1. UsernamePasswordAuthenticationFilter：认证
2. FilterSecurityInterceptor：授权
3. ExceptionTranslationFilter：异常处理
```

**配置示例：**
```java
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/public/**").permitAll()  // 公开接口
                .requestMatchers("/admin/**").hasRole("ADMIN")  // 需要 ADMIN 角色
                .anyRequest().authenticated()  // 其他需要认证
            )
            .formLogin(form -> form
                .loginPage("/login")  // 自定义登录页
                .defaultSuccessUrl("/home")  // 登录成功后跳转
            )
            .csrf(csrf -> csrf.disable());  // 禁用 CSRF（API 项目）

        return http.build();
    }

    @Bean
    public UserDetailsService userDetailsService() {
        // 自定义用户详情服务
        return new CustomUserDetailsService();
    }
}
```

**JWT 集成：**
```java
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                   HttpServletResponse response,
                                   FilterChain chain) {
        // 1. 从请求头获取 Token
        String token = request.getHeader("Authorization");

        // 2. 解析 Token，获取用户信息
        Authentication authentication = jwtTokenProvider.getAuthentication(token);

        // 3. 设置到 SecurityContext
        SecurityContextHolder.getContext().setAuthentication(authentication);

        chain.doFilter(request, response);
    }
}
```

---

## 六、常见场景问题

### 13. 如何解决 Bean 循环依赖

**问题：实际项目中如何避免循环依赖？**

**参考答案：**

**场景：订单服务需要调用库存服务，库存服务需要回调订单服务**

```java
// 方案 1：使用 @Lazy
@Service
public class OrderService {
    @Autowired
    @Lazy
    private InventoryService inventoryService;
}

// 方案 2：引入中间层 - 事件驱动
@Service
public class OrderService {

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    public void createOrder(Order order) {
        // 创建订单
        orderRepository.save(order);

        // 发布事件，而不是直接调用
        eventPublisher.publishEvent(new OrderCreatedEvent(order));
    }
}

@Component
public class InventoryListener {

    @EventListener
    public void handleOrderCreated(OrderCreatedEvent event) {
        // 监听事件，扣减库存
    }
}

// 方案 3：使用 ApplicationContext 动态获取
@Service
public class OrderService implements ApplicationContextAware {

    private ApplicationContext context;

    @Override
    public void setApplicationContext(ApplicationContext context) {
        this.context = context;
    }

    public void method() {
        // 延迟获取
        InventoryService service = context.getBean(InventoryService.class);
    }
}
```

---

### 14. @Async 异步调用

**问题：如何使用 @Async？有什么注意事项？**

**参考答案：**

**配置：**
```java
@Configuration
@EnableAsync
public class AsyncConfig {

    @Bean
    public TaskExecutor taskExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(10);
        executor.setMaxPoolSize(20);
        executor.setQueueCapacity(100);
        executor.setThreadNamePrefix("async-");
        executor.initialize();
        return executor;
    }
}
```

**使用：**
```java
@Service
public class EmailService {

    @Async
    public void sendEmail(String to, String content) {
        // 异步执行，不阻塞主线程
        mailUtil.send(to, content);
    }
}

// 调用
@Service
public class UserService {

    @Autowired
    private EmailService emailService;  // 必须注入代理对象

    public void register(User user) {
        userRepository.save(user);
        emailService.sendEmail(user.getEmail(), "欢迎注册"); // 异步
    }
}
```

**注意事项：**
```java
// 1. 必须通过 Spring 容器调用（不能 this 调用）
@Service
public class UserService {

    @Async
    public void asyncMethod() {}

    public void method() {
        this.asyncMethod(); // 失效 - this 不是代理对象
    }
}

// 2. @Async 方法不能是 private
@Async
private void asyncMethod() {} // 失效

// 3. 异常处理
@Async
public CompletableFuture<String> asyncMethod() {
    try {
        // 业务逻辑
        return CompletableFuture.completedFuture("success");
    } catch (Exception e) {
        return CompletableFuture.failedFuture(e);
    }
}
```

---

### 15. 事件驱动机制

**问题：Spring 事件机制如何使用？**

**参考答案：**

**定义事件：**
```java
@Getter
public class OrderCreatedEvent extends ApplicationEvent {
    private final Order order;

    public OrderCreatedEvent(Object source, Order order) {
        super(source);
        this.order = order;
    }
}
```

**发布事件：**
```java
@Service
public class OrderService {

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    public void createOrder(Order order) {
        orderRepository.save(order);
        // 发布事件
        eventPublisher.publishEvent(new OrderCreatedEvent(this, order));
    }
}
```

**监听事件：**
```java
@Component
public class OrderListener {

    @EventListener
    public void handleOrderCreated(OrderCreatedEvent event) {
        // 同步处理
        log.info("订单创建：{}", event.getOrder().getId());
    }

    @EventListener
    @Async("taskExecutor")  // 异步处理
    public void sendNotification(OrderCreatedEvent event) {
        // 发送通知
        notificationService.send(event.getOrder());
    }
}
```

**事务监听：**
```java
@Component
public class OrderListener {

    // 事务提交后才执行
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void afterCommit(OrderCreatedEvent event) {
        // 确保事务提交后才执行
    }
}
```

---

### 16. 条件注解 @Conditional 使用

**问题：如何根据条件装配 Bean？**

**参考答案：**

**内置条件注解：**
```java
// 类路径存在时
@ConditionalOnClass(RedisTemplate.class)
@Configuration
public class RedisConfig {}

// 类路径不存在时
@ConditionalOnMissingClass("com.mongodb.MongoClient")
@Configuration
public class MysqlConfig {}

// Bean 存在时
@ConditionalOnBean(RedisTemplate.class)
@Configuration
public class CacheConfig {}

// Bean 不存在时
@ConditionalOnMissingBean(RedisTemplate.class)
@Bean
public RedisTemplate<String, Object> redisTemplate() {
    return new RedisTemplate<>();
}

// 配置属性满足条件
@ConditionalOnProperty(
    name = "cache.type",
    havingValue = "redis",
    matchIfMissing = false
)
@Configuration
public class RedisCacheConfig {}

// SpEL 表达式
@ConditionalOnExpression("${cache.enabled} and ${cache.type == 'redis'}")
@Configuration
public class RedisCacheConfig {}
```

**自定义条件：**
```java
public class WindowsCondition implements Condition {

    @Override
    public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
        return context.getEnvironment().getProperty("os.name")
            .contains("Windows");
    }
}

@Conditional(WindowsCondition.class)
@Configuration
public class WindowsConfig {}
```

---

## 七、踩坑点

### 17. 事务失效常见原因

**问题：总结一下项目中遇到的 @Transactional 失效场景**

**参考答案：**

```java
// 1. 方法不是 public
@Transactional
private void method() {} // 失效

// 2. 同类内部调用
@Service
public class OrderService {
    @Transactional
    public void method1() {
        this.method2(); // 失效 - this 调用
    }
    @Transactional
    public void method2() {}
}

// 3. 异常被捕获
@Transactional
public void method() {
    try {
        doSomething();
    } catch (Exception e) {
        log.error("error", e); // 吞异常，不回滚
    }
}

// 4. 异常类型不匹配
@Transactional  // 默认只回滚 RuntimeException
public void method() throws IOException {
    throw new IOException(); // 不会回滚
}
// 解决：
@Transactional(rollbackFor = Exception.class)

// 5. 类未被 Spring 管理
public class OrderService {  // 没有 @Service
    @Transactional
    public void method() {}
}

// 6. 多线程调用
@Service
public class OrderService {
    @Autowired
    private ExecutorService executor;

    @Transactional
    public void method() {
        executor.submit(() -> {
            // 新线程，不在原事务中
            orderRepository.save(order);
        });
    }
}

// 7. 数据库不支持事务
// MyISAM 不支持事务

// 8. 未配置事务管理器
// 在多数据源场景，需要指定 TransactionManager
@Transactional(transactionManager = "primaryTransactionManager")
```

---

### 18. Bean 重复加载问题

**问题：多个 Jar 包中有相同的 Bean 类，如何指定优先级？**

**参考答案：**

```java
// 场景：两个 Jar 都有 UserService

// 方案 1：使用 @Primary
@Primary
@Service
public class MainUserService implements UserService {}

// 方案 2：使用 @Qualifier
@Service
@Qualifier("primaryUserService")
public class PrimaryUserService implements UserService {}

@Autowired
@Qualifier("primaryUserService")
private UserService userService;

// 方案 3：排除自动装配
@SpringBootApplication
@ComponentScan(excludeFilters = {
    @ComponentScan.Filter(type = FilterType.REGEX, pattern = "com.example.old.*")
})

// 方案 4：条件装配
@ConditionalOnProperty(name = "service.type", havingValue = "new")
@Service
public class NewUserService {}
```

---

### 19. 循环依赖导致代理对象问题

**问题：@Async 导致的循环依赖如何解决？**

**参考答案：**

```java
// 问题场景
@Service
public class OrderService {

    @Autowired
    private InventoryService inventoryService;

    @Async
    public void asyncMethod() {}
}

@Service
public class InventoryService {

    @Autowired
    private OrderService orderService;
}
// 报错：Bean currently in creation

// 解决方案 1：使用 @Lazy
@Service
public class InventoryService {

    @Autowired
    @Lazy
    private OrderService orderService;
}

// 解决方案 2：配置允许循环引用
// application.yml
spring:
  main:
    allow-circular-references: true

// 解决方案 3：重构设计，引入中间层
```

---

## 八、高频场景题

### 20. 实现一个限流切面

**问题：用 Spring AOP 实现一个接口限流功能**

**参考答案：**

**定义注解：**
```java
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface RateLimiter {
    int value() default 10;  // 每秒请求数
    int timeout() default 1;  // 超时时间（秒）
}
```

**实现切面：**
```java
@Aspect
@Component
public class RateLimiterAspect {

    private final Map<String, RateLimiter> limiters = new ConcurrentHashMap<>();

    @Around("@annotation(rateLimiter)")
    public Object around(ProceedingJoinPoint point, RateLimiter rateLimiter) throws Throwable {
        String key = point.getSignature().toString();

        com.google.common.util.concurrent.RateLimiter limiter =
            limiters.computeIfAbsent(key, k ->
                com.google.common.util.concurrent.RateLimiter.create(rateLimiter.value()));

        if (!limiter.tryAcquire(rateLimiter.timeout(), TimeUnit.SECONDS)) {
            throw new RateLimitException("请求过于频繁，请稍后再试");
        }

        return point.proceed();
    }
}
```

**使用：**
```java
@RestController
public class OrderController {

    @GetMapping("/orders")
    @RateLimiter(value = 100)  // 每秒 100 次请求
    public Result<List<Order>> list() {
        return Result.ok(orderService.list());
    }
}
```

---

### 21. 实现一个分布式锁注解

**问题：用 Spring AOP 实现分布式锁**

**参考答案：**

**定义注解：**
```java
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface DistributedLock {
    String key();  // 锁的 key
    long timeout() default 10;  // 超时时间（秒）
}
```

**实现切面：**
```java
@Aspect
@Component
public class DistributedLockAspect {

    @Autowired
    private RedissonClient redissonClient;

    @Around("@annotation(lock)")
    public Object around(ProceedingJoinPoint point, DistributedLock lock) throws Throwable {
        String lockKey = parseKey(lock.key(), point.getArgs());

        RLock rLock = redissonClient.getLock(lockKey);

        try {
            boolean acquired = rLock.tryLock(lock.timeout(), TimeUnit.SECONDS);

            if (!acquired) {
                throw new LockAcquisitionException("获取锁失败");
            }

            return point.proceed();
        } finally {
            if (rLock.isHeldByCurrentThread()) {
                rLock.unlock();
            }
        }
    }

    private String parseKey(String key, Object[] args) {
        // 支持 SpEL 表达式
        // 如：#order.id
        return key;
    }
}
```

**使用：**
```java
@Service
public class OrderService {

    @DistributedLock(key = "order:lock:#orderId", timeout = 30)
    public void processOrder(String orderId) {
        // 只有持有锁的线程才能执行
    }
}
```

---

### 22. 实现自定义 Starter

**问题：如何开发一个自定义 SpringBoot Starter？**

**参考答案：**

**项目结构：**
```
custom-spring-boot-starter
├── src/main/java
│   └── com/example/custom
│       ├── CustomAutoConfiguration.java
│       ├── CustomProperties.java
│       └── CustomService.java
└── src/main/resources
    └── META-INF
        └── spring
            └── org.springframework.boot.autoconfigure.AutoConfiguration.imports
```

**属性配置：**
```java
@ConfigurationProperties(prefix = "custom")
public class CustomProperties {
    private String name;
    private boolean enabled = true;

    // getters and setters
}
```

**自动配置：**
```java
@Configuration
@EnableConfigurationProperties(CustomProperties.class)
@ConditionalOnProperty(prefix = "custom", name = "enabled", havingValue = "true", matchIfMissing = true)
public class CustomAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean
    public CustomService customService(CustomProperties properties) {
        return new CustomService(properties.getName());
    }
}
```

**自动装配配置文件：**
```
# META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports
com.example.custom.CustomAutoConfiguration
```

**使用：**
```xml
<!-- pom.xml -->
<dependency>
    <groupId>com.example</groupId>
    <artifactId>custom-spring-boot-starter</artifactId>
    <version>1.0.0</version>
</dependency>
```

```yaml
# application.yml
custom:
  name: example
```

```java
@Service
public class UserService {

    @Autowired
    private CustomService customService;

    public void method() {
        customService.doSomething();
    }
}
```

---

## 总结

Spring 面试重点：
- **核心**：IOC、AOP 原理
- **Bean**：生命周期、作用域、循环依赖
- **事务**：传播机制、隔离级别、失效场景
- **SpringBoot**：自动装配原理、启动流程
- **MVC**：请求处理流程、常用注解
- **实践**：@Async、事件、条件装配、自定义注解
