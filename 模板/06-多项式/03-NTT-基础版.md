# NTT：基础版

> **用途：** 在支持 NTT 的质数模数下计算多项式卷积。系数从常数项存起，取值在 $[0,mod)$。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `ntt(A, n, op)` | 变换结果存回 `A`，$n=\lvert A\rvert$ | $O(n\log n)$ | $n$ 为二的幂且整除 $mod-1$；$op=1$ 正变换，$op=-1$ 逆变换 |
| `A *= B`、`A * B` | 长度为 $n,m$ 的两个多项式相乘 | $O((n+m)\log(n+m))$ | 空输入返回空；非空时，补到能容纳 $n+m-1$ 项的最小二次幂 |

换模数时把 `G` 改为对应原根，`Gi` 为其逆元。依赖 `qpow` 和 `inv`。模乘用 `i64`，取 $mod\le3\times10^9$；例如 $mod=998244353$ 时变换长度最多 $2^{23}$。

正逆变换均按自然顺序输出。每层合并前后两半的对应项，单位根逐层平方。`rt` 按方向和长度缓存初始单位根，`tmp` 按最大变换长度保留。层数为奇数时，最后一层直接写回 `A`，使变换前后的 `A.data()` 不变。

**常数参考（ms）：** 模数为 $998244353$，两个不同的等长多项式相乘。

| $n=m$ | 变换长度 | 耗时 |
|:---|:---|:---|
| $10^5$ | $2^{18}$ | $10.446$ |
| $131100$ | $2^{19}$ | $21.6717$ |
| $131400$ | $2^{19}$ | $23.2995$ |
| $524340$ | $2^{21}$ | $108.2124$ |
| $10^6$ | $2^{21}$ | $102.469$ |

```cpp
const int G = 3, Gi = qpow(G, mod-2);

void ntt(vector<int> &A, int n, int op) {
    static vector<int> tmp;
    static int rt[2][32];
    tmp.resize(n);
    int &r = rt[op < 0][__lg(n)];
    if (!r) r = qpow(op > 0 ? G : Gi, (mod-1)/n);
    for (int len = 1, w = r; len < n; len *= 2, w = w*w%mod) {
        auto &B = len == n/2 && __lg(n)%2 ? A : tmp;
        for (int i = 0, z = 1; i < n/2; i += len, z = z*w%mod)
            for (int j = i; j < i+len; j++) {
                int x = A[j], y = A[j+n/2];
                B[i+j] = x+y < mod ? x+y : x+y-mod;
                B[i+j+len] = (x >= y ? x-y : x-y+mod)*z%mod;
            }
        A.swap(B);
    }
    if (op > 0) return;
    int iv = inv(n);
    for (auto &x : A) x = x*iv%mod;
}

void operator*=(vector<int> &A, vector<int> B) {
    if (A.empty() || B.empty()) return A.clear();
    int need = A.size()+B.size()-1, cnt = 1ll<<__lg(2*need-1);
    A.resize(cnt), B.resize(cnt);
    ntt(A, cnt, 1), ntt(B, cnt, 1);
    for (int i = 0; i < cnt; i++) A[i] = A[i]*B[i]%mod;
    ntt(A, cnt, -1);
    A.resize(need);
}

vector<int> operator*(vector<int> A, vector<int> B) { A *= move(B); return A; }
```
