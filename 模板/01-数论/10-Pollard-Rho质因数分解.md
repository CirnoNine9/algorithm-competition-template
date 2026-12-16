# Pollard–Rho 质因数分解

> **用途：** Miller–Rabin 判素，Pollard–Rho 分解质因数。
>
> **依赖：** `rng` 和 `qpow(a, b, mod)`。快速幂中的乘法和平方都要用 `i128`。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `isPrime(n)` | 判断 $n$ 是否为质数 | $O(\log n)$ | 固定 $7$ 个底数 |
| `pollardRho(n)` | 返回一个非平凡因子 | 期望 $O(\sqrt p)$ | $n$ 为合数，$p$ 为最小质因子 |
| `factorize(n)` | 返回按质因子升序排列的 `{质因子, 指数}` | 期望 $O(n^{1/4})$ | $n=1$ 时返回空数组 |

**已验证范围：** $1\le n\le10^{18}$。

**常数参考（ms）：**

| 操作 | 输入 | 耗时 |
|:---|:---|:---|
| `isPrime` | $10^5$ 个 $[9\times10^8,10^9)$ 内的质数 | $233.1868$ |
| `isPrime` | $10^5$ 个 $[9\times10^{17},10^{18})$ 内的质数 | $471.8574$ |
| `factorize` | $100$ 个半素数，两个质因子均在 $[9\times10^8,10^9)$ 内 | $80.495$ |

```cpp
const int TEST[] = {2, 325, 9375, 28178, 450775, 9780504, 1795265022};
int lowbit(int x) {return x&-x;}

bool isPrime(int n) {
    if (n < 3 || n%2 == 0) return n == 2;
    if (n%3 == 0) return n == 3;
    int t = __lg(lowbit(n-1)), u = (n-1)>>t;
    for (auto a : TEST) {
        if (a%n == 0) continue;
        a = qpow(a, u, n); // i128
        if (a == 1) continue;
        for (int i = 1; i < t && a != n-1; i++) a = (i128)a*a%n;
        if (a != n-1) return 0;
    }
    return 1;
}

int pollardRho(int n) {
    if (n%2 == 0) return 2;
    if (n%3 == 0) return 3;
    while (1) {
        int c = rng()%(n-1)+1, y = 0, g = 1;
        for (int len = 1; g == 1; len *= 2) {
            int x = y;
            for (int i = 1; i <= len; i++) {
                y = ((i128)y*y+c)%n;
                g = (i128)g*abs(x-y)%n;
                if (i%128 == 0 || i == len) {
                    g = gcd(g, n);
                    if (g != 1) break;
                }
            }
        }
        if (g < n) return g;
    }
}

vector<pii> factorize(int n) {
    map<int, int> A;
    auto dfs = [&](auto &&dfs, int n, int cnt) -> void {
        if (n == 1) return;
        if (isPrime(n)) {
            A[n] += cnt;
            return;
        }
        int p = pollardRho(n), c = 0;
        while (n%p == 0) n/=p, c++;
        dfs(dfs, p, c*cnt), dfs(dfs, n, cnt);
    };
    dfs(dfs, n, 1);
    vector<pii> ans;
    for (auto [p, c] : A) ans.push_back({p, c});
    return ans;
}
```
