# Dinic 最大流

> **用途：** 求有向图上从 $S$ 到 $T$ 的最大流，$S\ne T$。
>
> **下标：** 点从 $0$ 开始编号。正向边编号为 $2,4,6,\ldots$，反向边编号为 `i^1`。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `Flow(n)` | 建 $n$ 个点的空图 | $O(n)$ | 可省略 $n$，自动扩点总计 $O(n)$ |
| `addEdge(u, v, cap)` | 加容量为 $cap$ 的边 $u\to v$，返回边号 | 均摊 $O(1)$ | 重边分别编号 |
| `maxFlow(S, T, limit)` | 继续增广，返回本次新增流量 | $O(n^2m)$ | 本次最多增广 $limit$，默认 $10^{18}$ |
| `getEdge(i)` | 返回原边的起点、终点、容量和当前流量 | $O(1)$ | $i$ 为正向边号 |
| `changeEdge(i, cap, flow)` | 修改原边的容量和流量 | $O(1)$ | $0\le flow\le cap$，续流前需满足流量守恒 |

**最小割：** 若本次增广量小于 $limit$，则 `d[u] != -1` 的点构成最小割的源点侧。

**已验证范围：** $n\le 2\times 10^5$，$m\le 4\times 10^5$，$0\le cap,limit\le 10^{18}$。

```cpp
const int INF = 1e18;

struct Flow {
    int S, T;
    vector<array<int, 3>> e;
    vector<int> h, d, cur;

    Flow(int n = 0) : e(2), h(n), d(n), cur(n) {}

    void resize(int n) {
        if ((int)h.size() >= n) return;
        h.resize(n), d.resize(n), cur.resize(n);
    }

    int addEdge(int u, int v, int cap) {
        resize(max(u, v)+1);
        int id = e.size();
        e.push_back({v, cap, h[u]}), h[u] = id;
        e.push_back({u, 0, h[v]}), h[v] = id^1;
        return id;
    }

    struct Edge {
        int from, to, cap, flow;
    };

    Edge getEdge(int i) {
        return {e[i^1][0], e[i][0], e[i][1]+e[i^1][1], e[i^1][1]};
    }

    void changeEdge(int i, int cap, int flow) {
        e[i][1] = cap-flow, e[i^1][1] = flow;
    }

    bool bfs() {
        fill(d.begin(), d.end(), -1);
        queue<int> q;
        d[S] = 0, q.push(S);
        while (q.size()) {
            int u = q.front();
            q.pop();
            for (int i = h[u]; i; i = e[i][2]) {
                auto [v, cap, nxt] = e[i];
                if (!cap || d[v] != -1) continue;
                d[v] = d[u]+1;
                if (v == T) return 1;
                q.push(v);
            }
        }
        return 0;
    }

    int dfs(int u, int mf) {
        if (u == T) return mf;
        int sum = 0;
        for (int &i = cur[u]; i; i = e[i][2]) {
            auto &[v, cap, nxt] = e[i];
            if (!cap || d[v] != d[u]+1) continue;
            int f = dfs(v, min(mf-sum, cap));
            cap -= f, e[i^1][1] += f;
            sum += f;
            if (sum == mf) return sum;
        }
        d[u] = -1;
        return sum;
    }

    int maxFlow(int S_, int T_, int limit = INF) {
        S = S_, T = T_;
        resize(max(S, T)+1);
        int flow = 0;
        while (flow < limit && bfs()) {
            cur = h;
            flow += dfs(S, limit-flow);
        }
        return flow;
    }
};
```
