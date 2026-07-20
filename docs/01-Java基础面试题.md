# Java 基础面试题

## 一、Java 基础

### 1. Java 面向对象三大特性

**问题：请解释封装、继承、多态**

**参考答案：**
- **封装**：将数据和方法包装在类中，通过访问修饰符控制访问权限，隐藏实现细节
  ```java
  public class User {
      private String name; // 私有属性，外部无法直接访问
      public String getName() { return name; } // 提供公共访问方法
  }
  ```
- **继承**：子类继承父类的属性和方法，实现代码复用和扩展
- **多态**：同一方法在不同对象下有不同行为，分为编译时多态（方法重载）和运行时多态（方法重写）

---

### 2. 重写与重载的区别

| 区别点 | 重写（Override） | 重载（Overload） |
|---|---|---|
| 发生范围 | 父子类之间 | 同一个类中 |
| 方法签名 | 必须相同 | 方法名相同，参数列表不同 |
| 返回类型 | 相同或为子类型 | 无要求 |
| 访问修饰符 | 不能更严格 | 无要求 |
| 异常 | 不能抛出新的受检异常 | 无要求 |

---

### 3. == 和 equals 的区别

**问题：请解释 == 和 equals 的区别，以及如何正确重写 equals**

**参考答案：**
```java
// == 比较的是内存地址
String s1 = new String("hello");
String s2 = new String("hello");
System.out.println(s1 == s2);        // false - 不同对象
System.out.println(s1.equals(s2));    // true  - 内容相同

// 正确重写 equals 的方式
@Override
public boolean equals(Object obj) {
    // 1. 检查是否为同一对象
    if (this == obj) return true;
    // 2. 检查是否为null或类型不同
    if (obj == null || getClass() != obj.getClass()) return false;
    // 3. 强制类型转换并比较关键字段
    User other = (User) obj;
    return Objects.equals(id, other.id);
}
```

**踩坑点：**
- 重写 equals 时必须重写 hashCode
- 作为 Map 的 Key 时，equals 和 hashCode 都要正确实现

---

### 4. hashCode 和 equals 的关系

**问题：为什么重写 equals 时必须重写 hashCode？**

**参考答案：**

1. **契约规定**：两个对象 equals 相同，hashCode 必须相同
2. **哈希集合依赖**：HashMap、HashSet 等基于 hashCode 定位桶，再通过 equals 精确比较

**错误示例（踩坑）：**
```java
class BadUser {
    private String name;

    @Override
    public boolean equals(Object obj) {
        // 重写了 equals 但没重写 hashCode
        return this.name.equals(((BadUser)obj).name);
    }
    // 没有重写 hashCode！！！
}

Map<BadUser, String> map = new HashMap<>();
map.put(new BadUser("张三"), "value1");
String result = map.get(new BadUser("张三")); // 返回 null！找不到！
```

**正确写法：**
```java
@Override
public boolean equals(Object obj) {
    if (this == obj) return true;
    if (obj == null || getClass() != obj.getClass()) return false;
    return Objects.equals(name, ((User)obj).name);
}

@Override
public int hashCode() {
    return Objects.hash(name); // 使用相同字段生成 hashCode
}
```

---

### 5. String、StringBuffer、StringBuilder 区别

| 类 | 可变性 | 线程安全 | 性能 | 使用场景 |
|---|---|---|---|---|
| String | 不可变 | 安全 | 低（拼接产生新对象） | 常量、少量拼接 |
| StringBuilder | 可变 | 不安全 | 高 | 单线程大量拼接 |
| StringBuffer | 可变 | 安全（synchronized） | 中等 | 多线程大量拼接 |

```java
// 错误示例 - 性能差
String result = "";
for (int i = 0; i < 1000; i++) {
    result += i; // 每次都创建新对象
}

// 正确示例
StringBuilder sb = new StringBuilder();
for (int i = 0; i < 1000; i++) {
    sb.append(i); // 原地修改，不创建新对象
}
```

---

## 二、Java 集合框架

### 6. HashMap 底层原理（高频）

**问题：请详细说明 HashMap 的底层实现原理**

**参考答案：**

**JDK 1.8 后的结构：**
- **数组 + 链表 + 红黑树**
- 默认初始容量 16，负载因子 0.75
- 链表长度 >= 8 且数组长度 >= 64 时转为红黑树

**put 过程：**
```java
1. 计算 key 的 hashCode：hash(key)
2. 定位数组索引：(n - 1) & hash
3. 判断位置是否为空：
   - 空 → 直接插入
   - 非空 → 遍历链表/红黑树：
     * key 相同 → 覆盖旧值
     * key 不同 → 插入新节点（链表转树判断）
4. 判断是否扩容：size > threshold（容量 * 负载因子）
```

**扩容机制：**
- 新容量 = 旧容量 * 2
- threshold = 新容量 * 0.75
- 数据迁移：重新计算所有元素的位置

**面试加分点：**
- 为什么用 (n-1) & hash 而不是 hash % n？位运算效率更高
- 为什么负载因子是 0.75？时间和空间折衷
- 为什么要转红黑树？链表过长查找效率 O(n)，红黑树 O(log n)

---

### 7. ConcurrentHashMap 底层原理

**问题：ConcurrentHashMap 是如何保证线程安全的？**

**参考答案：**

**JDK 1.7 vs 1.8：**
| 版本 | 锁机制 | 结构 |
|---|---|---|
| 1.7 | 分段锁（Segment） | Segment 数组 + HashEntry 数组 + 链表 |
| 1.8 | CAS + synchronized | Node 数组 + 链表 + 红黑树 |

**JDK 1.8 实现：**
```java
// put 操作
final V putVal(K key, V value, boolean onlyIfAbsent) {
    // 1. 计算 hash
    // 2. 遍历数组
    for (Node<K,V>[] tab = table;;) {
        Node<K,V> f; int n, i, fh;

        // 3. 如果数组未初始化，CAS 初始化
        if (tab == null || (n = tab.length) == 0)
            tab = initTable();

        // 4. 桶为空，CAS 插入
        else if ((f = tab[i = (n - 1) & hash]) == null) {
            if (casTabAt(tab, i, null, new Node<K,V>(hash, key, value, null)))
                break;
        }

        // 5. 桶不为空，synchronized 锁住首个节点
        else {
            synchronized (f) { // 只锁当前桶
                // 链表/红黑树操作
            }
        }
    }
    // 6. 判断是否需要扩容
}
```

**关键点：**
- **锁粒度**：只锁当前桶，不是整张表
- **CAS + synchronized**：空桶用 CAS，非空用 synchronized
- **size 计算**：使用 CounterCell，避免频繁竞争

---

### 8. ArrayList 和 LinkedList 区别

| 特性 | ArrayList | LinkedList |
|---|---|---|
| 底层结构 | 动态数组 | 双向链表 |
| 随机访问 | O(1) | O(n) |
| 头部插入 | O(n) - 需要移动元素 | O(1) |
| 尾部插入 | O(1) - 通常有预留空间 | O(1) |
| 内存占用 | 较少 | 较大（每个节点存前后指针） |
| 适用场景 | 频繁随机访问 | 频繁增删 |

**踩坑点：**
- LinkedList 并不是所有增删都快！中间插入需要先定位到位置 O(n)
- ArrayList 扩容时涉及数组复制，建议初始化时指定容量

---

## 三、Java 并发

### 9. 线程创建方式

**1. 继承 Thread 类**
```java
class MyThread extends Thread {
    @Override
    public void run() {
        System.out.println("线程运行");
    }
}
new MyThread().start();
```

**2. 实现 Runnable 接口**
```java
class MyRunnable implements Runnable {
    @Override
    public void run() {
        System.out.println("线程运行");
    }
}
new Thread(new MyRunnable()).start();
```

**3. 实现 Callable 接口（有返回值）**
```java
class MyCallable implements Callable<String> {
    @Override
    public String call() throws Exception {
        return "执行结果";
    }
}

FutureTask<String> task = new FutureTask<>(new MyCallable());
new Thread(task).start();
String result = task.get(); // 阻塞获取结果
```

**4. 线程池创建（推荐）**
```java
ExecutorService pool = Executors.newFixedThreadPool(10);
pool.execute(() -> System.out.println("任务执行"));
```

---

### 10. synchronized 和 Lock 的区别

| 特性 | synchronized | Lock（ReentrantLock） |
|---|---|---|
| 锁类型 | 隐式锁（JVM 层面） | 显式锁（API 层面） |
| 使用方式 | 关键字 | 需要手动 lock/unlock |
| 是否可中断 | 不可中断 | 可中断（lockInterruptibly） |
| 是否公平 | 非公平 | 可选公平/非公平 |
| 条件变量 | 单条件（wait/notify） | 多条件（Condition） |
| 性能 | JDK 1.6 后优化较好 | 高竞争时更优 |

**使用示例：**
```java
// synchronized
synchronized (object) {
    // 临界区代码
}

// ReentrantLock
ReentrantLock lock = new ReentrantLock();
try {
    lock.lock();
    // 临界区代码
} finally {
    lock.unlock(); // 必须在 finally 中释放
}
```

**踩坑点：**
- Lock 忘记 unlock 会导致死锁，必须在 finally 中释放
- synchronized 发生异常时 JVM 自动释放锁

---

### 11. synchronized 锁升级过程（高频）

**问题：请解释 synchronized 的锁升级过程**

**参考答案：**

synchronized 的锁状态会从低到高升级：**无锁 → 偏向锁 → 轻量级锁 → 重量级锁**

```
无锁（匿名偏向）
    ↓
偏向锁（Mark Word 记录线程 ID）
    ↓
轻量级锁（CAS 自旋）
    ↓
重量级锁（操作系统互斥量）
```

**详细说明：**

1. **偏向锁**：
   - 只有一个线程访问时，偏向该线程
   - Mark Word 存储线程 ID
   - 撤销需要等到全局安全点

2. **轻量级锁**：
   - 有其他线程竞争时升级
   - 线程自旋等待（CAS 循环尝试获取锁）
   - 适用于短时间锁

3. **重量级锁**：
   - 自旋超过一定次数或竞争激烈
   - 使用 OS 互斥量，线程挂起（用户态→内核态切换）
   - 性能开销大

**面试加分点：**
- 为什么需要锁升级？减少不必要的开销
- 偏向锁在 JDK 15 后默认禁用（-XX:+UseBiasedLocking）
- 可以通过 -XX:PreBlockSpin 调整自旋次数

---

### 12. volatile 关键字

**问题：volatile 的作用和实现原理是什么？**

**参考答案：**

**三大特性：**
1. **可见性**：修改后立即刷新到主内存，读取时从主内存读取
2. **不保证原子性**：i++ 操作不是原子的
3. **禁止指令重排序**：通过内存屏障实现

**使用场景：**
```java
// 场景 1：状态标志位
volatile boolean shutdownRequested;

public void shutdown() {
    shutdownRequested = true;
}

public void doWork() {
    while (!shutdownRequested) {
        // 工作逻辑
    }
}

// 场景 2：单例模式 DCL
public class Singleton {
    private static volatile Singleton instance; // 必须加 volatile

    public static Singleton getInstance() {
        if (instance == null) {
            synchronized (Singleton.class) {
                if (instance == null) {
                    instance = new Singleton();
                }
            }
        }
        return instance;
    }
}
```

**为什么 DCL 需要 volatile？**
- `instance = new Singleton()` 字节码层面分三步：
  1. 分配内存
  2. 初始化对象
  3. 将引用指向内存

- 指令重排可能导致 1→3→2，其他线程获取到未初始化的对象

---

### 13. ThreadLocal 原理与内存泄漏

**问题：ThreadLocal 的实现原理是什么？为什么会导致内存泄漏？**

**参考答案：**

**实现原理：**
```java
// Thread 维护一个 ThreadLocalMap
Thread {
    ThreadLocalMap threadLocals; // key 是 ThreadLocal，value 是存储的值
}

// ThreadLocalMap 是特殊的 HashMap
// key 是弱引用（WeakReference）
// value 是强引用
```

**内存泄漏原因：**
```
ThreadLocalMap {
    Entry extends WeakReference<ThreadLocal<?>> {
        Object value; // 强引用
    }
}
```

1. ThreadLocal 对象被回收（弱引用）
2. Entry 的 key 变为 null
3. 但 value 仍然是强引用，无法被 GC
4. Thread 一直不结束（线程池场景），value 永远无法回收

**解决方案：**
```java
threadLocal.remove(); // 使用后必须手动清理
```

**面试加分点：**
- 线程池场景要特别注意
- JDK 8 中 ThreadLocalMap 在 key 为 null 时会主动清理
- 但最好养成 remove 的习惯

---

### 14. 线程池原理及参数配置（高频）

**问题：请说明线程池的7个参数及执行流程**

**参考答案：**

**7个核心参数：**
```java
ThreadPoolExecutor executor = new ThreadPoolExecutor(
    10,                        // 1. corePoolSize：核心线程数
    20,                        // 2. maximumPoolSize：最大线程数
    60L,                       // 3. keepAliveTime：非核心线程存活时间
    TimeUnit.SECONDS,          // 4. 单位
    new ArrayBlockingQueue<>(100), // 5. workQueue：任务队列
    Executors.defaultThreadFactory(), // 6. 线程工厂
    new ThreadPoolExecutor.CallerRunsPolicy() // 7. 拒绝策略
);
```

**执行流程：**
```
1. 任务来了，核心线程数未满 → 创建核心线程执行
           ↓ 未满
2. 核心线程已满，任务队列未满 → 任务放入队列等待
           ↓ 已满
3. 队列已满，最大线程数未满 → 创建非核心线程执行
           ↓ 已满
4. 最大线程数已满 → 执行拒绝策略
```

**4种拒绝策略：**

| 策略 | 说明 |
|---|---|
| AbortPolicy（默认） | 抛出异常 |
| CallerRunsPolicy | 调用者线程执行 |
| DiscardPolicy | 直接丢弃 |
| DiscardOldestPolicy | 丢弃队列最老的任务 |

**线程数配置公式（CPU密集型/IO密集型）：**
```java
// CPU 密集型
int n = Runtime.getRuntime().availableProcessors();
poolSize = n + 1;

// IO 密集型
poolSize = n * (1 + IO时间/CPU时间);
// 一般设置为 n * 2
```

**踩坑点：**
- **不要用 Executors 工具类创建**：默认队列无界可能导致 OOM
- **自定义线程池，指定有界队列**

---

## 四、JVM

### 15. JVM 内存结构

**问题：请画出 JVM 的内存结构图**

**参考答案：**

```
┌─────────────────────────────────────────┐
│              JVM 内存                    │
├─────────────────────────────────────────┤
│  程序计数器（Program Counter Register） │
│  - 记录当前执行的字节码行号               │
│  - 线程私有，不会 OOM                    │
├─────────────────────────────────────────┤
│  虚拟机栈（VM Stack）                    │
│  - 方法调用、局部变量                     │
│  - StackOverflowError / OOM             │
│  - 线程私有                               │
├─────────────────────────────────────────┤
│  本地方法栈（Native Method Stack）       │
│  - Native 方法调用                       │
│  - 线程私有                               │
├─────────────────────────────────────────┤
│  堆（Heap）                              │
│  - 对象实例、数组                         │
│  - GC 主要区域                           │
│  - 线程共享                               │
├─────────────────────────────────────────┤
│  方法区（Method Area）                   │
│  - 类信息、常量、静态变量                 │
│  - 线程共享                               │
│  - JDK 8 后为元空间（MetaSpace）         │
├─────────────────────────────────────────┤
│  直接内存（Direct Memory）               │
│  - NIO、堆外内存                         │
│  - 不受 JVM 堆大小限制                   │
└─────────────────────────────────────────┘
```

---

### 16. 垃圾回收算法与 GC Roots

**问题：什么是 GC Roots？有哪些垃圾回收算法？**

**参考答案：**

**GC Roots（垃圾收集的起点）：**
1. 虚拟机栈中引用的对象
2. 方法区中类静态属性引用的对象
3. 方法区中常量引用的对象
4. 本地方法栈中 JNI 引用的对象

**可达性分析：**
```
从 GC Roots 开始向下搜索，不可达的对象即为可回收对象
```

**垃圾回收算法：**

| 算法 | 说明 | 优缺点 |
|---|---|---|
| **标记-清除** | 标记可回收对象，直接清除 | 简单但有内存碎片 |
| **标记-整理** | 标记后整理，将存活对象向一端移动 | 无碎片但效率稍低 |
| **复制** | 将存活对象复制到另一块区域 | 无碎片，适合新生代 |
| **分代收集** | 根据对象生命周期分代回收 | 新生代用复制，老年代用标记-整理 |

---

### 17. 垃圾收集器

**问题：请说明常见垃圾收集器的特点和区别**

**参考答案：**

**垃圾收集器分类：**

| 收集器 | 类型 | 世代 | 特点 | 适用场景 |
|---|---|---|---|---|
| Serial | 串行 | 新生代/老年代 | 单线程，STW 时间长 | 客户端、小内存 |
| Parallel | 并行 | 新生代/老年代 | 多线程，关注吞吐量 | 后台计算、批处理 |
| CMS | 并发 | 老年代 | 低延迟，并发标记清理 | Web 应用 |
| G1 | 分区 | 全堆 | 可预测停顿，分区回收 | 大内存应用 |
| ZGC | 并发 | 全堆 | 极低停顿（<10ms） | 大内存、低延迟要求 |

**CMS 收集器（Concurrent Mark Sweep）：**
```
1. 初始标记（STW）- 快速标记 GC Roots
2. 并发标记 - GC Roots Tracing
3. 重新标记（STW）- 修正并发标记的变化
4. 并发清除 - 清除垃圾
```
**缺点：**
- CPU 敏感
- 产生浮动垃圾
- 标记-清除算法有内存碎片

**G1 收集器（Garbage First）：**
```
- 将堆划分为多个 Region（大小 1-32MB）
- 跟踪每个 Region 的垃圾价值
- 优先回收垃圾多的 Region（Garbage First）
- 可预测停顿时间
```

**面试加分点：**
- JDK 9 后 G1 成为默认收集器
- JDK 11 引入 ZGC（生产级）
- JDK 17 ZGC 支持配置内存大小

---

### 18. 类加载机制与双亲委派

**问题：请解释类的加载过程和双亲委派模型**

**参考答案：**

**类加载过程：**
```
1. 加载（Loading）
   - 读取 class 文件字节码
   - 创建 Class 对象

2. 验证（Verification）
   - 字节码合法性检查

3. 准备（Preparation）
   - 为静态变量分配内存，设默认值

4. 解析（Resolution）
   - 将符号引用转为直接引用

5. 初始化（Initialization）
   - 执行 <clinit> 方法（静态变量赋值、静态代码块）
```

**双亲委派模型：**
```
BootstrapClassLoader（启动类加载器）
    ↓
ExtensionClassLoader（扩展类加载器）
    ↓
ApplicationClassLoader（应用类加载器）
    ↓
CustomClassLoader（自定义类加载器）
```

**工作流程：**
1. 类加载器收到加载请求
2. 委派给父加载器
3. 父加载器无法加载时，自己才尝试加载

**为什么需要双亲委派？**
- **安全性**：防止恶意代码替换核心类（如 java.lang.String）
- **唯一性**：避免重复加载，确保类全局唯一

**如何打破双亲委派？**
```java
// 自定义类加载器，重写 loadClass 方法
@Override
protected Class<?> loadClass(String name, boolean resolve) {
    // 优先自己加载，不委托给父加载器
    // 如 Tomcat、OSGi 等场景需要
}
```

---

## 五、Java 新特性

### 19. Lambda 表达式与 Stream API

**问题：请说明 Lambda 表达式的使用场景**

**参考答案：**

**Lambda 表达式：**
```java
// 传统写法
new Thread(new Runnable() {
    @Override
    public void run() {
        System.out.println("Hello");
    }
}).start();

// Lambda 写法
new Thread(() -> System.out.println("Hello")).start();

// 带参数
List<String> list = Arrays.asList("a", "b", "c");
list.forEach((String s) -> System.out.println(s));
list.forEach(s -> System.out.println(s)); // 类型推断
```

**Stream API（高频使用）：**
```java
// filter 过滤
list.stream()
    .filter(s -> s.length() > 1)
    .collect(Collectors.toList());

// map 转换
list.stream()
    .map(String::toUpperCase)
    .collect(Collectors.toList());

// flatMap 扁平化
List<List<Integer>> nested = Arrays.asList(
    Arrays.asList(1, 2),
    Arrays.asList(3, 4)
);
nested.stream()
    .flatMap(List::stream)
    .collect(Collectors.toList()); // [1, 2, 3, 4]

// 分组
Map<String, List<User>> grouped = users.stream()
    .collect(Collectors.groupingBy(User::getCity));
```

---

### 20. Optional 类

**问题：如何优雅地处理空指针？**

**参考答案：**

**传统方式的问题：**
```java
User user = getUser();
if (user != null && user.getAddress() != null
    && user.getAddress().getCity() != null) {
    return user.getAddress().getCity();
}
return null;
```

**Optional 方式：**
```java
Optional<User> optional = Optional.ofNullable(getUser());

// orElse - 提供默认值
String city = optional.map(User::getAddress)
    .map(Address::getCity)
    .orElse("未知城市");

// orElseThrow - 抛出异常
String city = optional.map(User::getAddress)
    .map(Address::getCity)
    .orElseThrow(() -> new IllegalArgumentException("用户不存在"));

// ifPresent - 存在时执行
optional.ifPresent(u -> System.out.println(u.getName()));

// filter - 条件过滤
optional.filter(u -> u.getAge() > 18)
    .ifPresent(u -> System.out.println("成年用户"));
```

**注意点：**
- Optional 不是序列化的，不要作为类的字段
- Optional 不应该作为方法参数
- 适合作为返回值使用

---

## 六、高频场景题

### 21. 两个线程交替打印 1-100

**问题：用两个线程交替打印数字**

**参考答案：**

**方式一：synchronized + wait/notify**
```java
class Printer {
    private int num = 1;
    private final int max = 100;

    public synchronized void printOdd() {
        while (num <= max) {
            if (num % 2 == 1) {
                System.out.println(Thread.currentThread().getName() + ": " + num++);
                notify();
            } else {
                try { wait(); } catch (InterruptedException e) {}
            }
        }
    }

    public synchronized void printEven() {
        while (num <= max) {
            if (num % 2 == 0) {
                System.out.println(Thread.currentThread().getName() + ": " + num++);
                notify();
            } else {
                try { wait(); } catch (InterruptedException e) {}
            }
        }
    }
}
```

**方式二：ReentrantLock + Condition**
```java
class Printer {
    private int num = 1;
    private final int max = 100;
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition condition = lock.newCondition();

    public void print(int remainder) {
        while (num <= max) {
            lock.lock();
            try {
                while (num % 2 != remainder && num <= max) {
                    condition.await();
                }
                if (num <= max) {
                    System.out.println(Thread.currentThread().getName() + ": " + num++);
                    condition.signalAll();
                }
            } catch (InterruptedException e) {
            } finally {
                lock.unlock();
            }
        }
    }
}
```

---

### 22. 实现一个阻塞队列

**问题：请手写一个阻塞队列**

**参考答案：**

```java
public class MyBlockingQueue<E> {
    private final Queue<E> queue = new LinkedList<>();
    private final int capacity;
    private final Lock lock = new ReentrantLock();
    private final Condition notEmpty = lock.newCondition();
    private final Condition notFull = lock.newCondition();

    public MyBlockingQueue(int capacity) {
        this.capacity = capacity;
    }

    public void put(E element) throws InterruptedException {
        lock.lock();
        try {
            while (queue.size() == capacity) {
                notFull.await(); // 队列满，等待
            }
            queue.offer(element);
            notEmpty.signal(); // 唤醒消费者
        } finally {
            lock.unlock();
        }
    }

    public E take() throws InterruptedException {
        lock.lock();
        try {
            while (queue.isEmpty()) {
                notEmpty.await(); // 队列空，等待
            }
            E element = queue.poll();
            notFull.signal(); // 唤醒生产者
            return element;
        } finally {
            lock.unlock();
        }
    }
}
```

---

## 七、容易踩坑的地方

### 23. BigDecimal 精度问题

**问题：为什么不能用 double 做金额计算？**

**参考答案：**

```java
// 错误示例
double a = 0.1;
double b = 0.2;
System.out.println(a + b); // 输出 0.30000000000000004

// 错误的 BigDecimal 构造方式
BigDecimal d1 = new BigDecimal(0.1); // 仍然是精度问题
System.out.println(d1); // 0.1000000000000000055511151231257827021181583404541015625

// 正确方式
BigDecimal d2 = new BigDecimal("0.1"); // 使用字符串
BigDecimal d3 = BigDecimal.valueOf(0.1); // 或 valueOf
System.out.println(d2); // 0.1
```

**金额计算最佳实践：**
```java
// 加减
BigDecimal result = amount1.add(amount2);

// 乘除 - 注意保留精度和舍入模式
BigDecimal result = amount1.multiply(amount2)
    .setScale(2, RoundingMode.HALF_UP);

// 除法 - 必须指定精度和舍入模式，否则抛异常
BigDecimal result = amount1.divide(amount2, 2, RoundingMode.HALF_UP);

// 比较大小 - 不要用 equals，用 compareTo
if (amount1.compareTo(amount2) > 0) {
    // amount1 > amount2
}
```

---

### 24. 日期时间处理

**问题：SimpleDateFormat 为什么是线程不安全的？**

**参考答案：**

```java
// 错误示例 - 线程不安全
private static SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd");

// 错误原因：Calendar 是实例变量，多线程会相互覆盖

// 解决方案 1：每次创建新对象（性能差）
String date = new SimpleDateFormat("yyyy-MM-dd").format(new Date());

// 解决方案 2：ThreadLocal（推荐）
private static ThreadLocal<SimpleDateFormat> threadLocalSdf =
    ThreadLocal.withInitial(() -> new SimpleDateFormat("yyyy-MM-dd"));

// 解决方案 3：使用 DateTimeFormatter（JDK 8+，线程安全）
private static DateTimeFormatter formatter =
    DateTimeFormatter.ofPattern("yyyy-MM-dd");
String date = LocalDateTime.now().format(formatter);
```

**Java 8 日期时间 API：**
```java
// 创建
LocalDate date = LocalDate.now();
LocalTime time = LocalTime.now();
LocalDateTime dateTime = LocalDateTime.now();

// 解析
LocalDate parsed = LocalDate.parse("2024-01-01");

// 格式化
String formatted = dateTime.format(DateTimeFormatter.ISO_DATE);

// 计算
LocalDate tomorrow = date.plusDays(1);
LocalDate nextMonth = date.plusMonths(1);

// 时区处理
ZonedDateTime zonedDateTime = ZonedDateTime.now(ZoneId.of("Asia/Shanghai"));
```

---

### 25. 异常处理最佳实践

**问题：请说明异常处理的最佳实践和常见误区**

**参考答案：**

**常见误区：**

```java
// 误区 1：吞掉异常
try {
    doSomething();
} catch (Exception e) {
    // 什么都不做，异常消失
}

// 误区 2：捕获太宽泛
try {
    doSomething();
} catch (Exception e) { // 捕获所有异常
    e.printStackTrace();
}

// 误区 3：用异常处理业务逻辑
if (user == null) {
    throw new RuntimeException("用户不存在"); // 应该返回 Result 而非异常
}

// 误区 4：finally 中 return
try {
    return 1;
} catch (Exception e) {
    return 2;
} finally {
    return 3; // 永远返回 3！try 和 catch 的 return 被覆盖
}
```

**最佳实践：**

```java
// 1. 具体捕获
try {
    Integer.parseInt(input);
} catch (NumberFormatException e) {
    log.warn("输入格式错误: {}", input);
    return Result.error("请输入数字");
}

// 2. 保留原始异常
try {
    doSomething();
} catch (IOException e) {
    throw new BusinessException("操作失败", e); // 保留 cause
}

// 3. try-with-resources（自动关闭资源）
try (FileInputStream fis = new FileInputStream("file.txt");
     BufferedReader reader = new BufferedReader(new InputStreamReader(fis))) {
    // 使用资源
} // 自动关闭，即使发生异常

// 4. 不要在 finally 中抛出异常，会覆盖原有异常
try {
    // 可能抛出异常 A
} finally {
    // 如果抛出异常 B，异常 A 将丢失
    closeResource(); // 如果可能抛异常，内部 try-catch
}
```

**自定义异常：**
```java
// 业务异常 - 不需要回滚事务
@Data
public class BusinessException extends RuntimeException {
    private String code;
    private String message;

    public BusinessException(String message) {
        super(message);
        this.message = message;
    }
}

// 系统异常 - 需要回滚事务
public class SystemException extends RuntimeException {
    public SystemException(String message, Throwable cause) {
        super(message, cause);
    }
}
```

---

### 26. 泛型擦除与桥接方法

**问题：什么是泛型擦除？有什么限制？**

**参考答案：**

**泛型擦除：**
```java
// 编写代码时
List<String> list = new ArrayList<>();
list.add("hello");

// 编译后（泛型被擦除）
List list = new ArrayList();
list.add("hello");

// 类型检查只在编译期存在
// 运行时 List<String> 和 List<Integer> 是同一个类型
```

**泛型限制：**

```java
// 限制 1：不能用基本类型
List<int> list = new ArrayList<>(); // 编译错误
List<Integer> list = new ArrayList<>(); // 正确

// 限制 2：不能创建泛型数组
List<String>[] array = new List<String>[10]; // 编译错误
List<?>[] array = new List<?>[10]; // 可以用通配符

// 限制 3：不能实例化类型参数
public <T> void create() {
    T t = new T(); // 编译错误
}

// 解决方式：传递 Class 对象
public <T> T create(Class<T> clazz) {
    return clazz.newInstance();
}

// 限制 4：重载时泛型不生效
public void method(List<String> list) {}
public void method(List<Integer> list) {} // 编译错误 - 擦除后签名相同
```

**桥接方法（Bridge Method）：**
```java
class Parent {
    public void set(Object obj) {}
}

class Child extends Parent {
    @Override
    public void set(String str) {} // 编译器会生成桥接方法
}

// 编译器实际生成：
class Child extends Parent {
    public void set(String str) {}

    // 桥接方法 - 确保多态
    public void set(Object obj) {
        set((String) obj);
    }
}
```

---

## 总结

Java 基础面试重点：
- **集合框架**：HashMap、ConcurrentHashMap 原理
- **并发**：synchronized、Lock、线程池、volatile
- **JVM**：内存结构、GC、类加载、双亲委派
- **基础**：equals/hashCode、String、泛型
- **实践**：BigDecimal、日期处理、异常处理
