# Link–Cut Tree

> **用途：** 维护一片能连边、删边的森林。本版可以查路径的点权异或，也可以把路径上的每个点权都异或上同一个数。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `Splay lct(n)` | 建立 $n$ 个独立的点 | $O(n)$ | 点编号 $1$ 到 $n$；点权初始为 $0$，空间 $O(n)$ |
| `setValue(x, w)` | 把点 `x` 的权值改成 `w` | 均摊 $O(\log n)$ | 是赋值，不是异或上 `w` |
| `link(x, y)` | 在点 `x` 和点 `y` 之间连一条边 | 均摊 $O(\log n)$ | 先把 `x` 设为根；只有两点不连通才连边 |
| `cut(x, y)` | 删掉直接连接 `x` 和 `y` 的那条边 | 均摊 $O(\log n)$ | 先把 `x` 设为根；若没有这条边，不删边 |
| `makeRoot(x)` | 把 `x` 设为所在树的根 | 均摊 $O(\log n)$ | 不改边 |
| `findRoot(x)` | 返回 `x` 所在树当前的根 | 均摊 $O(\log n)$ | 比较两点的返回值可判断它们是否连通 |
| `split(x, y)` | 把 `x` 到 `y` 的路径放进一棵以 `y` 为根的辅助 Splay | 均摊 $O(\log n)$ | 两点必须连通；路径异或是 `lct.tr[y].val` |
| `xorPath(x, y, w)` | 把 `x` 到 `y` 路径上每个点的权值都异或上 `w` | 均摊 $O(\log n)$ | 两点必须连通，包含两端 |
| `access(x)` | 把当前树根到 `x` 的路径接到同一棵辅助树 | 均摊 $O(\log n)$ | 要取根到 `x` 的路径结果，再调 `splay(x)` |

`split(x, y)` 先把 `x` 设为所在原树的根，再执行 `access(y)`、`splay(y)`。这时 `y` 是辅助 Splay 的根，里面恰好是 `x` 到 `y` 路径上的点，包含两端。查询直接取 `tr[y].val`；整条路径要异或上一个数，只给这棵辅助树的根 `y` 打标记。

`sz` 只数辅助 Splay 里的点。把这些点都异或上 `t` 时，只有点数为奇数才需要把整棵辅助树的异或值也异或上 `t`。

以当前根为准找 LCA 时，先 `access(x)`，再取 `access(y)` 的返回值，要求两点连通。改维护路径和或最大值时，调整 `pushUp` 和 `tr[0]` 的初值，并按题意移除或改写路径异或标记。要维护与方向有关的结果，正向和反向各存一份，`flip` 时交换。

```cpp
struct Splay {
    #define ls(u) tr[u].s[0]
    #define rs(u) tr[u].s[1]
    #define fa(u) tr[u].p
    int n;
    struct Node {
        pii s;
        int p, val, w, rev, tag, sz = 1;
    };
    vector<Node> tr;

    void pushUp(int u) {
        if (!u) return;
        tr[u].sz = tr[ls(u)].sz + tr[rs(u)].sz + 1;
        tr[u].val = tr[ls(u)].val^tr[rs(u)].val^tr[u].w;
    }

    void flip(int u) {
        if (!u) return;
        swap(ls(u), rs(u)), tr[u].rev ^= 1;
    }

    void applyXor(int u, int t) {
        if (!u) return;
        tr[u].w ^= t, tr[u].tag ^= t;
        if (tr[u].sz%2) tr[u].val ^= t;
    }

    void pushDown(int u) {
        if (tr[u].rev) {
            flip(ls(u)), flip(rs(u));
            tr[u].rev = 0;
        }
        if (tr[u].tag) {
            applyXor(ls(u), tr[u].tag), applyXor(rs(u), tr[u].tag);
            tr[u].tag = 0;
        }
    }

    bool isRoot(int u) {
        return ls(fa(u)) != u && rs(fa(u)) != u;
    }

    void pushAll(int u) {
        if (!isRoot(u)) pushAll(fa(u));
        pushDown(u);
    }

    void rotate(int x) {
        int y = fa(x), z = fa(y), k = rs(y) == x, w = tr[x].s[k^1];
        if (!isRoot(y)) tr[z].s[rs(z)==y] = x;
        tr[y].s[k] = w, tr[x].s[k^1] = y;
        fa(w) = y, fa(y) = x, fa(x) = z;
        pushUp(y), pushUp(x);
    }

    void splay(int x) {
        pushAll(x);
        while (!isRoot(x)) {
            int y = fa(x), z = fa(y);
            if (!isRoot(y)) ((rs(z)==y)^(rs(y)==x)) ? rotate(x) : rotate(y);
            rotate(x);
        }
    }

    int access(int x) {
        int y = 0;
        for (; x; y = x, x = fa(x)) {
            splay(x);
            rs(x) = y, pushUp(x);
        }
        return y;
    }

    void expose(int x) { access(x), splay(x); }
    void makeRoot(int x) { expose(x), flip(x); }

    int findRoot(int x) {
        expose(x);
        while (ls(x)) pushDown(x), x = ls(x);
        splay(x);
        return x;
    }

    void split(int x, int y) { makeRoot(x), expose(y); }

    void xorPath(int x, int y, int w) { split(x, y), applyXor(y, w); }

    void link(int x, int y) {
        makeRoot(x);
        if (findRoot(y) != x) fa(x) = y;
    }

    void setValue(int x, int w) {
        splay(x);
        tr[x].w = w, pushUp(x);
    }

    void cut(int x, int y) {
        split(x, y);
        if (ls(y) == x && !rs(x)) ls(y) = fa(x) = 0, pushUp(y);
    }

    Splay(int n): n(n), tr(n+1) { tr[0].sz = 0; }

    #undef ls
    #undef rs
    #undef fa
};
```
