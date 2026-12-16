# Delaunay 三角剖分

> **用途：** 对平面整点集做 Delaunay 三角剖分，同时构造 Voronoi 图。
>
> **依赖：** `Point<int>`、`Point<double>`、`Line<double>` 和“圆”中的 `inCircle()`。空圆判定和外心分子用 `i128`（`using i128 = __int128;`）。
>
> **退化情况：** 重复点只保留一个。去重后不足三个点或全共线时，`edge` 连接相邻点，`line` 保存对应的垂直平分线，`tri`、`vor`、`g`、`ray` 均为空。共圆时取一种合法剖分，允许外心重合、对偶边长为 $0$。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `Delaunay(a)` | 用分治和半边构造剖分及 Voronoi 图 | 时间 $O(n\log n)$，空间 $O(n)$ | |
| `build(a)` | 用新点集重建，覆盖原结果 | 时间 $O(n\log n)$，空间 $O(n)$ | 条件同构造函数 |
| `p[i]` | 排序去重后的点 | - | 点编号均为 `p` 的下标 |
| `tri[i]` | 第 $i$ 个三角形的三个顶点编号 | - | 逆时针，最小编号在前 |
| `edge[i]` | 一条 Delaunay 无向边 $(u,v)$ | - | $u<v$，每条边只出现一次 |
| `g[i]` | 与 `tri[i]` 共边的三角形编号 | - | 不含外部面，邻接表有序 |
| `vor[i]` | `tri[i]` 的外心 | - | 若 `g[i]` 含 $j$，则 `vor[i]` 与 `vor[j]` 连成有限 Voronoi 边 |
| `ray[i]` | `{f, u, v, d}` 表示从 `vor[f]` 沿 `d` 延伸的射线 | - | 对应凸包边 $(u,v)$，$u<v$，方向向量未归一化 |
| `line[i]` | `edge[i]` 的垂直平分线 | - | 仅全共线或只有两个不同点时有值 |

**已验证范围：** 输入点数 $0\le n\le5\times10^5$，坐标 $\lvert x\rvert,\lvert y\rvert\le10^9$。

## 常用性质

- **空圆：** 每个三角形的外接圆**内部**没有其他输入点。所有内边都满足局部空圆条件，剖分就是 Delaunay 剖分。
- **对偶：** 一个输入点对应一个 Voronoi 区域，三角形对应顶点，内边对应线段，凸包边对应射线。`g` 一般有环，遍历有限边时只取 $i<j$。
- Delaunay 图是平面图，包含所有凸包边。点不全共线时，设去重后有 $m$ 个点，凸包边界上有 $h$ 个点（含边上的共线点），则有 $3m-h-3$ 条边、$2m-h-2$ 个三角形。
- 无四点共圆时剖分唯一。共圆时合并重合外心、删去零长边，所得几何 Voronoi 图不变。
- Delaunay 剖分最大化所有三角形中的最小角。
- 去重后，最近点对、每个点的一条最近邻边及欧几里得最小生成树的边都在 `edge` 中。原点集有重复点时，另补零长边。

**常数参考（ms）：** `Delaunay(a)`，含排序去重、剖分及 Voronoi 图。

| 输入 | 点数 | 耗时 |
|:---|:---|:---|
| 随机点 | $10^5$ | $99.238$ |
| 随机点 | $2\times10^5$ | $209.920$ |
| 随机点 | $5\times10^5$ | $574.564$ |
| 整点网格 | $2\times10^5$ | $110.762$ |
| 全共线 | $2\times10^5$ | $16.757$ |

```cpp
struct Delaunay {
    using P = Point<int>;
    using F = Point<double>;
    struct Ray { int f, u, v; F d; };

    vector<P> p;
    vector<array<int, 3>> tri;
    vector<array<int, 2>> edge;
    vector<F> vor;
    vector<vector<int>> g;
    vector<Ray> ray;
    vector<Line<double>> line;

private:
    // i^1 反向，~u 表示单点 u，nxt 逆时针，f 是左面编号
    struct E { int u, pre, nxt, f = -1; };
    vector<E> e;
    int top = -1;

    int org(int i) { return i < 0 ? ~i : e[i].u; }
    P at(int i) { return p[org(i)]; }
    int side(int i, int j) { return i < 0 ? 0 : (at(i^1)-at(i))*(at(j)-at(i)); }

    void link(int a, int b) { e[a].nxt = b, e[b].pre = a; }

    int join(int a, int b) {
        int i = top;
        if (i < 0) i = e.size(), e.resize(i+2);
        else top = e[i].pre;
        auto ins = [&](int x, int a) {
            e[x] = {org(a), x, x};
            if (a >= 0) link(x, e[a].nxt), link(a, x);
        };
        ins(i, a < 0 ? a : e[a].pre), ins(i^1, b);
        return i;
    }

    void erase(int i) {
        for (int x : {i, i^1}) link(e[x].pre, e[x].nxt), e[x].u = -1;
        e[i].pre = top, top = i;
    }

    pair<int, int> solve(int l, int r) {
        if (r-l == 1) return {~l, ~l};
        int m = (l+r)/2;
        auto [x, a] = solve(l, m);
        auto [b, y] = solve(m, r);
        while (1) {
            if (side(a, b) > 0) a = e[a^1].pre;
            else if (side(b, a) < 0) b = e[b^1].nxt;
            else break;
        }
        int h = join(b, a);
        if (org(a) == l) x = h^1;
        if (org(b) == r-1) y = h;

        auto inside = [&](int i, int j) {
            return inCircle(at(h^1), at(h), at(i^1), at(j^1)) > 0;
        };
        auto pick = [&](bool left) -> int {
            int i = left ? e[h^1].nxt : e[h].pre;
            while (side(h, i^1) < 0) {
                int j = left ? e[i].nxt : e[i].pre;
                if (!inside(i, j)) return i;
                erase(i), i = j;
            }
            return -1;
        };
        while (1) {
            int i = pick(1), j = pick(0);
            if (i < 0 && j < 0) return {x, y};
            if (i < 0 || (j >= 0 && inside(i, j))) h = join(j^1, h^1);
            else h = join(h, i^1);
        }
    }

public:
    Delaunay(vector<P> a = {}) { build(move(a)); }

    void build(vector<P> a) {
        p = move(a);
        sort(p.begin(), p.end());
        p.erase(unique(p.begin(), p.end()), p.end());
        tri.clear(), edge.clear(), vor.clear(), g.clear(), ray.clear(), line.clear();
        int n = p.size();
        auto det = [&](P q) { return (p[1]-p[0])*(q-p[0]); };
        if (n < 3 || none_of(p.begin()+2, p.end(), det)) {
            for (int v = 1; v < n; v++) {
                P a = p[v-1], b = p[v];
                F m((a.x+b.x)/2.0, (a.y+b.y)/2.0), d(a.y-b.y, b.x-a.x);
                edge.push_back({v-1, v}), line.push_back({m-d, m+d});
            }
            return;
        }

        vector<array<int, 3>> id;
        e.reserve(6*n), id.reserve(3*n), edge.reserve(3*n);
        solve(0, n);
        for (int i = 0; i < (int)e.size(); i++)
            if (e[i].u < e[i^1].u) id.push_back({e[i].u, e[i^1].u, i});
        sort(id.begin(), id.end());
        for (auto [u, v, i] : id) {
            edge.push_back({u, v});
            int j = e[i^1].pre, k = e[i].nxt^1, w = e[k].u;
            P x = p[v]-p[u], y = p[w]-p[u];
            if (w < u || x*y <= 0) continue;
            e[i].f = e[j].f = e[k].f = tri.size();
            tri.push_back({u, v, w});
            i128 a = p[v].dis2()-p[u].dis2(), b = p[w].dis2()-p[u].dis2();
            double d = 2.0*(x*y);
            vor.push_back({(a*y.y - b*x.y)/d, (b*x.x - a*y.x)/d});
        }

        g.resize(tri.size());
        for (auto &v : g) v.reserve(3);
        for (auto [u, v, i] : id) {
            int a = e[i].f, b = e[i^1].f;
            if (a >= 0 && b >= 0) g[a].push_back(b), g[b].push_back(a);
            else {
                F d(p[u].y-p[v].y, p[v].x-p[u].x);
                ray.push_back({max(a, b), u, v, a < 0 ? d : d*-1.0});
            }
        }
        for (auto &v : g) sort(v.begin(), v.end());
        e = vector<E>(), top = -1;
    }
};
```
