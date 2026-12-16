# 基于值域预处理的 GCD

> **用途：** 多次求 $\gcd(x,y)$，只需按第一个参数 $x$ 的上限 $N$ 预处理。
>
> **使用条件：** 取 $B=\lceil\sqrt N\rceil$。两个参数用相同的有符号整数类型，混用时可能调用 `std::gcd`。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `init()` | 预处理三因子分解和 GCD 表 | $O(N+B^2)$ | 调用一次 |
| `gcd(x, y)` | 返回最大公约数 | $O(1)$ | $\gcd(0,0)=0$ |

**原理：** 将 $x$ 拆成 $abc$，其中 $a,b\le B$，若 $c>B$ 则 $c$ 为质数。小因子查表，大质数判断整除。每次从 $y$ 中除掉已取出的公因子，避免重复计算。

**已验证范围：** $0\le x\le N\le 10^7$，$|y|\le 10^{18}$。

**常数参考（ms）：** $N=10^6$，随机查询 $10^6$ 次。

| 预处理 | `gcd` | `std::gcd` |
|:---|:---|:---|
| $4.383$ | $20.7388$ | $71.7266$ |

```cpp
const int N = 1e6, B = 1e3; // B = sqrt(N)
array<signed, 3> FAC[N+9]; // 分解成3个<=B或质数的因子
signed GCD[B+9][B+9];

void init() {
    for (int i = 1; i <= B; i++) {
        GCD[i][0] = GCD[0][i] = i;
        for (int j = i; j <= B; j++) {
            GCD[i][j] = GCD[j][i] = GCD[i][j-i];
        }
    }

    vector<signed> prime;
    FAC[1] = {1, 1, 1};
    for (int i = 2; i <= N; i++) {
        if (!FAC[i][0]) {
            prime.push_back(i);
            FAC[i] = {1, 1, (signed)i};
        }
        for (auto p : prime) {
            if (i*p > N) break;
            auto &a = FAC[i*p];
            a = FAC[i];
            *min_element(a.begin(), a.end()) *= p;
            if (i%p == 0) break;
        }
    }
}

template <class T>
int gcd(T x, T y) {
    if (!x) return abs((int)y);
    auto [a, b, c] = FAC[x];
    a = GCD[a][abs(y%a)], y /= a;
    b = GCD[b][abs(y%b)], y /= b;
    signed r = abs(y%c);
    return a*b*(c <= B ? GCD[c][r] : (r ? 1 : c));
}
```
