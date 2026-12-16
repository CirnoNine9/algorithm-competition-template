# Barrett 约简

> **用途：** 模数 $m$ 编译时已知，直接用 `a % m`。模数读入后固定且需要频繁取模时，先写 `mod = Barrett(m);`，之后用 `a % mod`。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `Barrett(m)` | 预处理模数 | $O(1)$ | 换模数时重新构造 |
| `a % mod`、`a %= mod` | 求余、求余后写回 | $O(1)$ | 与 C++ 的 `a % m` 一致，负数取余可能为负 |
| `a + mod`、`a - mod`、`mod - a` | 把 `mod` 当作 $m$ 做加减 | $O(1)$ | |
| `mod / a`、`mod % a` | 用 $m$ 除以 $a$ 取商、取余 | $O(1)$ | $a\ne 0$ |

**原理：** 预处理 $B=\lfloor(2^{64}-1)/m\rfloor$。取 $|a|B$ 的高 $64$ 位估商，至多偏小 $1$，余数至多再减一次 $m$。

**已验证范围：** $1\le m\le 10^{18}$，$|a|\le 10^{18}$。写 `a*b % mod` 时，乘积仍需放进 `i64`。

**常数参考（ms）：** $m=10^9+7$，正负混合的随机 `i64`。

| 取模次数 | 原生 `%`（编译期常量） | 原生 `%`（运行时读入） | Barrett（运行时读入） |
|:---|:---|:---|:---|
| $10^8$ | $53.7066$ | $209.0388$ | $87.1742$ |
| $5\times10^8$ | $266.2281$ | $1051.5968$ | $433.1728$ |

```cpp
struct Barrett {
    using u64 = unsigned long long;
    using u128 = unsigned __int128;
    int m;
    u64 B;
    Barrett(int m = 2) : m(m), B(~0ull/m) {}

    friend int operator%(int a, const Barrett &mod) {
        u64 x = min(u64(a), -u64(a)); // |a|
        u64 q = u128(x)*mod.B >> 64;
        int r = x-q*mod.m;
        if (r >= mod.m) r -= mod.m;
        return a < 0 ? -r : r;
    }
    friend int &operator%=(int &a, const Barrett &mod) { return a = a%mod; }
    friend int operator+(int a, const Barrett &mod) { return a+mod.m; }
    friend int operator-(int a, const Barrett &mod) { return a-mod.m; }
    friend int operator-(const Barrett &mod, int a) { return mod.m-a; }
    friend int operator/(const Barrett &mod, int a) { return mod.m/a; }
    friend int operator%(const Barrett &mod, int a) { return mod.m%a; }
} mod;
```
