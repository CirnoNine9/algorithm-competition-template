# `pb_ds` 平衡树

> **用途：** 像 `set` 一样维护有序集合，还能查排名和第 $k$ 小。要保留重复值，用 `pair<值, 编号>` 当键。

GNU C++17。把整段模板放在 `using namespace std;` 之后、`#define int long long` 之前；声明变量时再写 `Tree<int> tr;`。

```cpp
#include <ext/pb_ds/assoc_container.hpp>
#include <ext/pb_ds/tree_policy.hpp>

template<class T, class Cmp = less<T>>
using Tree = __gnu_pbds::tree<T, __gnu_pbds::null_type, Cmp,
    __gnu_pbds::rb_tree_tag, __gnu_pbds::tree_order_statistics_node_update>;
```

## 排名与第 k 小

表中按默认的 `less<T>`（从小到大）说明。换比较器后，排名和边界查找都按比较器顺序。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `tr.insert(x)` | 往树 `tr` 插入键 `x` | $O(\log n)$ | 已存在时不重复插入，可用返回值的 `.second` 判断是否插入成功 |
| `tr.erase(x)`、`tr.erase(it)` | 从 `tr` 按键 `x` 或迭代器 `it` 删一个元素 | $O(\log n)$ | 按键删返回是否成功；按迭代器删前确保 `it != tr.end()`，返回后继迭代器 |
| `tr.order_of_key(x)` | 数 `tr` 中严格小于 `x` 的键 | $O(\log n)$ | 即从 $0$ 开始的排名；`x` 不在树里也能查 |
| `tr.find_by_order(k)` | 找 `tr` 中下标为 `k` 的键 | $O(\log n)$ | 从 $0$ 开始；越界返回 `tr.end()`。题目问第 $k$ 小就传 `k-1` |
| `tr.lower_bound(x)` | 找 `tr` 中第一个 $\ge x$ 的键 | $O(\log n)$ | 找不到返回 `tr.end()`；找严格前驱时，确认结果不是 `tr.begin()` 再往前一步 |
| `tr.upper_bound(x)` | 找 `tr` 中第一个 $> x$ 的键 | $O(\log n)$ | 即严格后继；找不到时返回 `tr.end()` |

例如插入 $3,7,7$，树里只有 $3,7$：

```cpp
Tree<int> tr;
tr.insert(3), tr.insert(7), tr.insert(7);
int r = tr.order_of_key(6);       // 1，只有 3 比 6 小
auto it = tr.find_by_order(1);    // 第 2 小，指向 7
tr.erase(it);                    // 删掉 7

Tree<int, greater<int>> rev;
rev.insert(3), rev.insert(7);
int y = *rev.find_by_order(0);    // 7，降序第一个
int s = rev.order_of_key(6);      // 1，只有 7 排在 6 前
```

如果比较器要引用局部变量，用 `decltype(cmp)` 指定类型，并把同一个 `cmp` 传给构造函数。`rev` 必须比 `tr` 活得久；树非空时不要改 `rev` 来切换顺序。

```cpp
bool rev = 1;
auto cmp = [&](int a, int b) { return rev ? a > b : a < b; };
Tree<int, decltype(cmp)> tr(cmp);
tr.insert(3), tr.insert(7);
int first = *tr.find_by_order(0);    // 7
```

## 有重复值时

第二维用正且唯一的编号，例如插入序号或原数组下标（从 $1$ 开始）。同值时按编号排，删的时候可以只删指定那一份。不要用 `less_equal`，树的比较器必须是严格弱序。

```cpp
Tree<pair<int, int>> tr;
tr.insert({5, 1}), tr.insert({5, 2}), tr.insert({8, 3});
int r = tr.order_of_key({5, 0});        // 0，严格小于 5 的个数
int x = tr.find_by_order(1)->first;     // 5，第 2 小也算重复值
tr.erase({5, 2});                      // 只删编号为 2 的 5
```

## 其他操作

`find`、`begin/end`、`rbegin/rend`、`size`、`empty`、`clear` 和 `swap` 用法与 `set` 相同。空间 $O(n)$。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `tr.join(b)` | 把树 `b` 的键并入 `tr` | $O(\log(n+m))$ | 两棵树的键值区间必须严格分开，可任一棵在前；结束后 `b` 为空 |
| `tr.split(x, b)` | 把 `tr` 中 $> x$ 的键移到 `b` | 最坏 $O(n+m)$ | 先清空 `b`，`tr` 保留 $\le x$ 的键 |
| `tr.erase_if(pred)` | 删除 `tr` 中所有满足 `pred(x)` 的键 `x` | $O(n\log n)$ | 返回删除个数 |
