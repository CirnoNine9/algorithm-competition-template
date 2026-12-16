# `pb_ds` 配对堆

> **用途：** 需要改掉堆中已有的元素、删指定元素或合并两个堆时用。只需要压入和弹出堆顶，先用 `std::priority_queue`。

GNU C++17。把整段模板放在 `using namespace std;` 之后、`#define int long long` 之前。`Heap<int>` 是大根堆，`Heap<int, greater<int>>` 是小根堆。

```cpp
#include <ext/pb_ds/priority_queue.hpp>

template<class T, class Cmp = less<T>>
using Heap = __gnu_pbds::priority_queue<T, Cmp, __gnu_pbds::pairing_heap_tag>;
```

## 插入、改值与删除

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `q.push(x)` | 往堆 `q` 插入元素 `x` | $O(1)$ | 返回该元素的句柄 `point_iterator`；两个相等的值有各自的句柄 |
| `q.top()` | 读取堆 `q` 的堆顶元素 | $O(1)$ | `q` 必须非空，不删除元素 |
| `q.pop()` | 删除堆 `q` 的堆顶元素 | 均摊 $O(\log n)$ | `q` 必须非空；被删元素的句柄失效 |
| `q.modify(it, x)` | 把 `q` 中句柄 `it` 对应的元素改为 `x` | 均摊 $O(\log n)$ | 可以调大或调小，改完仍用原句柄 |
| `q.erase(it)` | 删除 `q` 中句柄 `it` 对应的元素 | 均摊 $O(\log n)$ | 被删元素的句柄失效，其他元素的句柄不受影响 |

例如用小根堆更新某个任务的优先级。另一个也等于 $8$ 的元素不会被改掉，也不会被删掉。

```cpp
Heap<int, greater<int>> q;
auto it = q.push(8);
q.push(8);
q.modify(it, 3);          // 堆顶是 3；it 还是原来的句柄
q.erase(it);             // 删 3，堆顶重新变成 8
```

## 合并与拆分

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `q.join(b)` | 把堆 `b` 合并到堆 `q` | $O(1)$ | 结束后 `b` 为空，原来指向 `b` 元素的句柄要在 `q` 上用 |
| `q.split(pred, b)` | 把 `q` 中满足 `pred(x)` 的元素 `x` 移入 `b` | $O(n+m)$ | 先清空 `b`；操作后句柄在元素所在的堆上用 |

两堆的类型和比较规则要一致。`size`、`empty` 都是 $O(1)$，`clear` 是 $O(n)$，清空会让原有句柄全部失效。遍历 `begin/end` 不按堆顶弹出顺序，完整遍历 $O(n)$。空间 $O(n)$。
