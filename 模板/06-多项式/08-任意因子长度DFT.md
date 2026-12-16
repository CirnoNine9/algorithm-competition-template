# 任意因子长度 DFT

> **用途：** 在 $998244353$ 下处理长度不必为二次幂、但整除 $mod-1$ 的循环卷积；按因子 $2$、$7$、$17$ 递归分解变换长度。
>
> **复杂度：** 对当前平滑长度为 $O(n\log n)$；小规模分支使用 $O(n^2)$ 朴素 DFT。额外空间 $O(n)$，递归中会产生临时向量。
>
> **使用条件：** 必须满足 $n\mid (mod-1)$。使用基础版 NTT（自然顺序），不能直接替换成卡常版 NTT；`G`、`Gi` 和基础版 NTT 都要与当前模数匹配。

**常数参考（ms）：** 使用基础版 NTT 对两个等长多项式做循环卷积。

| $n$ | 耗时 |
|:---|:---|
| $487424$ | $114.262900$ |
| $974848$ | $223.331000$ |
| $1114112$ | $201.096800$ |

```cpp
void dftNaive(vector<int> &A, int op, int wn = 0) {
    int n = A.size();
    if (n <= 1) return;

    if (!wn) wn = qpow(op == 1 ? G : Gi, (mod-1)/n);
    vector<int> B(n);

    for (int i = 0, wi = 1; i < n; i++, wi = wi*wn%mod) {
        int pw = 1;
        for (int j = 0; j < n; j++) {
            B[i] = (B[i]+A[j]*pw)%mod;
            pw = pw*wi%mod;
        }
    }

    if (op == -1) {
        int ivn = inv(n);
        for (auto &x : B) x = x*ivn%mod;
    }
    A.swap(B);
}

void dft(vector<int> &A, int op = 1) {
    int n = A.size();
    if (!n) return;
    assert((mod-1)%n == 0), assert(op == 1 || op == -1);
    if (n == 1) return;

    auto dfs = [&](auto &&dfs, vector<int> &A) -> void {
        int n = A.size();
        if ((n&-n) == n) return ntt(A, n, op);
        if (n <= 64) return dftNaive(A, op);

        int r = n%17 == 0 ? 17 : 7, m = n/r;
        int wn = qpow(op == 1 ? G : Gi, (mod-1)/n), wr = qpow(wn, m);
        vector<int> B(n), t(r);

        for (int x = 0; x < m; x++) {
            for (int y = 0; y < r; y++) t[y] = A[x+m*y];
            dftNaive(t, op, wr);
            for (int s = 0; s < r; s++) B[s*m+x] = t[s];
        }

        t.resize(m);
        for (int s = 0, step = 1; s < r; s++, step = step*wn%mod) {
            int pw = 1;

            for (int x = 0; x < m; x++) {
                t[x] = B[s*m+x]*pw%mod;
                pw = pw*step%mod;
            }

            dfs(dfs, t);

            for (int x = 0; x < m; x++) A[s+r*x] = t[x];
        }
    };

    dfs(dfs, A);
}
```
