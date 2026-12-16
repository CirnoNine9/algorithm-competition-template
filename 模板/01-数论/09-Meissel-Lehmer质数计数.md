# Meissel–Lehmer 质数计数

> **用途：** 求不超过 $n$ 的质数个数 $\pi(n)$。
>
> **使用条件：** $N\ge\lfloor\sqrt n\rfloor$，$K\le\pi(N)$。第 $i$ 个质数 $p_i$ 对应 `prime[i-1]`。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `init()` | 筛到 $N$，预处理 $n\le M,\ a\le K$ 的 $\phi(n,a)$ | $O(N+KM)$ | 调用一次 |
| `calPi(n)` | 返回 $\pi(n)$ | 估算 $O(n^{2/3})$ | $n\le N$ 时直接查表 |

**递推：** $\phi(n,a)$ 表示 $[1,n]$ 中不被前 $a$ 个质数整除的数的个数，$\phi(n,0)=n$。

$$
\phi(n,a)=\phi(n,a-1)-\phi(\lfloor n/p_a\rfloor,a-1).
$$

取 $a=\pi(\lceil\sqrt[3]n\rceil)$，$b=\pi(\lfloor\sqrt n\rfloor)$。剩下的数只有 $1$、质数和两个质数的乘积。按较小的质因子枚举乘积，得

$$
\pi(n)=\phi(n,a)+a-1-\sum_{i=a+1}^b\big(\pi(\lfloor n/p_i\rfloor)-i+1\big).
$$

**已验证范围：** $N=4\times10^6$，$0\le n\le10^{13}$。

**常数参考（ms）：** 预处理 $24.1566$。

| $n$ | `calPi(n)` |
|:---|:---|
| $10^{10}$ | $1.462$ |
| $10^{11}$ | $17.0569$ |
| $10^{12}$ | $132.9857$ |
| $10^{13}$ | $1353.8525$ |

```cpp
const int N = 4e6; // 根号值域上限
const int M = 1e6, K = 60; // 预处理 phi
vector<bool> isP(N+9, 1);
vector<int> prime, pi(N+9);
signed phi[K+9][M/2+9];

void init() {
    isP[0] = isP[1] = 0;
    for (int i = 2; i <= N; i++) {
        if (isP[i]) prime.push_back(i);
        for (auto p : prime) {
            if (i*p > N) break;
            isP[i*p] = 0;
            if (i%p == 0) break;
        }
        pi[i] = pi[i-1]+isP[i];
    }
    vector<char> vis(M+9);
    for (int j = 1; j <= K; j++) {
        int p = prime[j-1];
        for (int i = p; i <= M; i += p) vis[i] = 1;
        for (int i = 1; i <= (M+1)/2; i++) {
            phi[j][i] = phi[j][i-1]+!vis[2*i-1]; // 只存奇数
        }
    }
}

int calPhi(int n, int a) {
    if (!a || !n) return n;
    if (n <= M && a <= K) return phi[a][(n+1)/2];
    int p = prime[a-1];
    if (n <= N && p*p >= n) return max(1ll, pi[n]-a+1);
    return calPhi(n, a-1)-calPhi(n/p, a-1);
}

int calPi(int n) {
    if (n <= N) return pi[n];
    int a = pi[(int)ceil(cbrt(n))], b = pi[(int)sqrt(n)];
    int res = calPhi(n, a)+a-1;
    for (int i = a; i < b; i++) {
        res -= calPi(n/prime[i])-i;
    }
    return res;
}
```
