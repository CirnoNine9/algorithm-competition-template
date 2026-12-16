# HLPP 最高标号预流推进

> **用途：** 求有向图上从 $s$ 到 $t$ 的最大流值，$s\ne t$。
>
> **下标：** 点可用 $0\sim n-1$ 或 $1\sim n$ 编号。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `Flow(n)` | 建 $n$ 个点的空图 | $O(n)$ | |
| `addEdge(u, v, c)` | 加容量为 $c$ 的边 $u\to v$ | 均摊 $O(1)$ | 可有重边，自环忽略 |
| `maxFlow(s, t)` | 返回最大流值 | $O(n^2\sqrt m)$ | 每张图求一次 |

**预流：** 先从源点送出流量，再优先处理有余流的最高点。无法到达汇点的点可能仍有余流，不能直接从残量网络还原逐边流量方案。

**已验证范围：** $n\le 2\times 10^5$，$m\le 4\times 10^5$，$0\le c\le 10^{18}$，源点出边容量之和不超过 $10^{18}$。

```cpp
struct Flow {
    struct Edge {
        int to, c, rev;
    };

    int n, s, t, maxh, maxgaph, work;
    vector<vector<Edge>> gr;
    vector<int> ov, h, cur, head, link, gap, pre, nxt;

    Flow(int n) : n(n), gr(n+1), ov(n+1), h(n+1), cur(n+1),
        head(n+1), link(n+1), gap(n+1), pre(n+1), nxt(n+1) {}

    void addEdge(int u, int v, int c) {
        if (u == v) return;
        int a = gr[u].size(), b = gr[v].size();
        gr[u].push_back({v, c, b}), gr[v].push_back({u, 0, a});
    }

    int maxFlow(int s_, int t_) {
        s = s_, t = t_;
        globalRelabel();
        for (auto &e : gr[s]) {
            if (e.c && h[e.to] < n) push(s, e, e.c);
        }
        while (maxh >= 0) {
            int u = head[maxh];
            if (u == -1) {
                maxh--;
                continue;
            }
            head[maxh] = link[u];
            discharge(u);
            if (work > 4*n) globalRelabel();
        }
        return ov[t];
    }

private:
    void activate(int u) {
        maxh = max(maxh, h[u]);
        link[u] = head[h[u]], head[h[u]] = u;
    }

    void push(int u, Edge &e, int f) {
        int v = e.to;
        if (!ov[v] && v != t) activate(v);
        e.c -= f, gr[v][e.rev].c += f;
        ov[u] -= f, ov[v] += f;
    }

    void setHeight(int u, int x) {
        h[u] = x, cur[u] = 0;
        if (x == n) return;
        maxgaph = max(maxgaph, x);
        pre[u] = -1, nxt[u] = gap[x];
        if (~nxt[u]) pre[nxt[u]] = u;
        gap[x] = u;
        if (ov[u]) activate(u);
    }

    void discharge(int u) {
        int nh = n, sz = gr[u].size();
        for (int i = cur[u]; i < sz; i++) {
            auto &e = gr[u][i];
            if (!e.c) continue;
            if (h[u] != h[e.to]+1) {
                nh = min(nh, h[e.to]+1);
                continue;
            }
            push(u, e, min(ov[u], e.c));
            if (!ov[u]) {
                cur[u] = i;
                return;
            }
        }
        work++;
        int x = h[u];
        if (~pre[u]) nxt[pre[u]] = nxt[u];
        else gap[x] = nxt[u];
        if (~nxt[u]) pre[nxt[u]] = pre[u];
        if (gap[x] == -1) {
            for (int i = x+1; i <= maxgaph; i++) {
                for (int v = gap[i]; ~v; v = nxt[v]) h[v] = n;
                gap[i] = -1;
            }
            h[u] = n, maxgaph = x-1;
            return;
        }
        for (int i = 0; i < cur[u]; i++) {
            auto &e = gr[u][i];
            if (e.c) nh = min(nh, h[e.to]+1);
        }
        setHeight(u, nh);
    }

    void globalRelabel() {
        work = maxh = maxgaph = 0;
        fill(h.begin(), h.end(), n);
        fill(gap.begin(), gap.end(), -1), fill(head.begin(), head.end(), -1);
        queue<int> q;
        int cnt = 1;
        h[t] = 0, q.push(t);
        while (q.size()) {
            int u = q.front();
            q.pop();
            for (auto &e : gr[u]) {
                int v = e.to;
                if (v == s || h[v] != n || !gr[v][e.rev].c) continue;
                setHeight(v, h[u]+1);
                if (++cnt == n-1) return;
                q.push(v);
            }
        }
    }
};
```
