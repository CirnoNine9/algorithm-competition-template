# Treap

> **用途：** 维护可重复的有序集合，支持排名、第 $k$ 小、严格前驱和后继。还能按值域拆树、合树、加值和求和。

$n$ 是不同值的个数；`cnt` 是当前值的重数，`info.cnt` 是子树内含重数的元素个数。优先级随机时，表中复杂度为期望复杂度；最坏时间和递归深度都可能是 $O(n)$。空间 $O(n)$。

| 操作/结构 | 含义 | 期望复杂度 | 备注 |
|---|---|---|---|
| `insert(val)` | 插入一个 `val` | $O(\log n)$ | 已有相同值就增加重数；返回对应节点 |
| `extract(val)` | 删除一个 `val` | $O(\log n)$ | `val` 必须存在；返回剩余节点，重数降到 $0$ 时返回 `nullptr` |
| `getRank(val)` | 数严格小于 `val` 的元素，再加一 | $O(\log n)$ | 含重数，从 $1$ 开始 |
| `getValue(rank)` | 找第 `rank` 小的元素 | $O(\log n)$ | 含重数，要求 $1\le rank\le size()$；返回节点 |
| `getPre(val)` | 找严格小于 `val` 的最大值 | $O(\log n)$ | 没有则返回 `nullptr` |
| `getNxt(val)` | 找严格大于 `val` 的最小值 | $O(\log n)$ | 没有则返回 `nullptr` |
| `size()` | 数整棵树里的元素 | $O(1)$ | 含重数 |
| `split(p, val, equal)` | 按值把 `p` 拆成左、右两棵树 | $O(\log n)$ | `equal=1` 时左树保留不大于 `val` 的键，否则只保留严格小于 `val` 的键 |
| `splitRange(p, l, r)` | 把 `p` 拆为值小于 `l`、位于 $[l,r]$、大于 `r` 的三棵树 | $O(\log n)$ | 用 `join` 按原顺序拼回 |
| `merge(x, y)` | 把 `x`、`y` 按值从小到大拼接 | $O(\log n)$ | `x` 的所有值必须严格小于 `y` 的所有值；有重叠用 `unite` |
| `unite(x, y)` | 合并可能有值域重叠的两棵树 | $O(m\log(n/m+1))$ | $n\ge m$ 是两棵树的结构节点数，$m=0$ 时为 $O(1)$；同值重数相加，原根不能再独立使用 |
| `rangeAdd(l, r, x)` | 给值在 $[l,r]$ 内的所有元素加 `x` | $O(\log n)$ | 加后，中间段和两侧仍须严格分开，不能压到相同值 |
| `rangeSum(l, r)` | 求值在 $[l,r]$ 内的所有元素之和 | $O(\log n)$ | 含重数，空区间返回 $0$ |

例如把所有不小于 `val` 的值加 `x`，可调用 `rangeAdd(val, INF, x)`，其中 `INF` 要覆盖当前最大值。所有键、标记、元素个数、和与中间乘积都要能用 `i64` 表示；若只有和需要更宽，改 `Info::sum`、`sum`、`rangeSum` 的返回和局部类型，以及计算乘积的类型。

要在子树上再维护最大值等信息，给 `Info` 加字段，更新单节点初值、左右信息合并和 `setAdd` 即可；拆树、拼树、排名等流程不用改。

```cpp
mt19937_64 rng(time(0));

struct Treap {
    using u64 = unsigned long long;

    struct Info {
        int cnt = 0, sum = 0;
        Info() = default;
        Info(int v, int c = 1): cnt(c), sum(v*c) {}
        friend Info operator+(const Info &A, const Info &B) {
            Info res;
            res.cnt = A.cnt+B.cnt, res.sum = A.sum+B.sum;
            return res;
        }
    };

    struct Node {
        array<Node*, 2> s{};
        int val, cnt = 1, add = 0;
        Info info;
        u64 key = rng();

        Node(int v): val(v), info(v) {}
        static Info getInfo(Node *p) { return p ? p->info : Info(); }

        void pushUp() { info = getInfo(s[0]) + Info(val, cnt) + getInfo(s[1]); }
        void setAdd(int x) { val += x, info.sum += x*info.cnt, add += x; }
        void pushDown() {
            if (!add) return;
            for (auto p : s) if (p) p->setAdd(add);
            add = 0;
        }
    };

    Node *root = nullptr;
    int size(Node *p) { return p ? p->info.cnt : 0; }
    int sum(Node *p) { return p ? p->info.sum : 0; }
    int size() { return size(root); }

    array<Node*, 2> split(Node *p, int val, bool equal = 1) {
        if (!p) return {};
        p->pushDown();
        if (p->val < val || (equal && p->val == val)) {
            auto a = split(p->s[1], val, equal);
            p->s[1] = a[0], p->pushUp();
            return {p, a[1]};
        }
        auto a = split(p->s[0], val, equal);
        p->s[0] = a[1], p->pushUp();
        return {a[0], p};
    }

    array<Node*, 3> splitRange(Node *p, int l, int r) {
        auto a = split(p, r);
        auto b = split(a[0], l, 0);
        return {b[0], b[1], a[1]};
    }

    Node *merge(Node *x, Node *y) {
        if (!x || !y) return x ? x : y;
        if (x->key > y->key) {
            x->pushDown();
            x->s[1] = merge(x->s[1], y), x->pushUp();
            return x;
        }
        y->pushDown();
        y->s[0] = merge(x, y->s[0]), y->pushUp();
        return y;
    }

    Node *unite(Node *x, Node *y) {
        if (!x || !y) return x ? x : y;
        if (x->key < y->key) swap(x, y);
        x->pushDown();
        auto a = splitRange(y, x->val, x->val);
        if (a[1]) x->cnt += a[1]->cnt, delete a[1];
        x->s[0] = unite(x->s[0], a[0]);
        x->s[1] = unite(x->s[1], a[2]);
        x->pushUp();
        return x;
    }

    Node *join(array<Node*, 3> a) { return merge(merge(a[0], a[1]), a[2]); }

    Node *change(int val, int d) {
        auto a = splitRange(root, val, val);
        Node *&p = a[1];
        if (!p) p = new Node(val);
        else if (p->cnt+d) p->cnt += d, p->pushUp();
        else delete p, p = nullptr;
        root = join(a);
        return p;
    }

    Node *insert(int val) { return change(val, 1); }
    Node *extract(int val) { return change(val, -1); }

    void rangeAdd(int l, int r, int x) {
        auto a = splitRange(root, l, r);
        if (a[1]) a[1]->setAdd(x);
        root = join(a);
    }

    int rangeSum(int l, int r) {
        auto a = splitRange(root, l, r);
        int ans = sum(a[1]);
        root = join(a);
        return ans;
    }

    int getRank(int val) {
        int ans = 1;
        for (Node *p = root; p; ) {
            p->pushDown();
            bool left = p->val < val;
            if (left) ans += size(p->s[0])+p->cnt;
            p = p->s[left];
        }
        return ans;
    }

    Node *getValue(int rank) {
        Node *p = root;
        while (1) {
            p->pushDown();
            int lsz = size(p->s[0]);
            if (rank <= lsz) p = p->s[0];
            else if (rank <= lsz+p->cnt) return p;
            else rank -= lsz+p->cnt, p = p->s[1];
        }
    }

    Node *neighbor(int val, bool nxt) {
        Node *ans = nullptr;
        for (Node *p = root; p; ) {
            p->pushDown();
            bool ok = nxt ? p->val > val : p->val < val;
            if (ok) ans = p;
            p = p->s[nxt^ok];
        }
        return ans;
    }

    Node *getPre(int val) { return neighbor(val, 0); }
    Node *getNxt(int val) { return neighbor(val, 1); }
};
```
