# 二次剩余：Cipolla

> **用途：** `cipolla(n)` 求 $x^2\equiv n\pmod{mod}$ 的最小非负解，无解返回 $-1$。$mod$ 为质数。
>
> **复杂度：** 期望时间 $O(\log mod)$，额外空间 $O(1)$。
>
> **依赖：** `qpow`。
>
> **返回值：** 若返回 $x>0$ 且 $mod$ 为奇数，另一个根为 $mod-x$。

**原理：** $mod\equiv 3\pmod 4$ 时直接算 $n^{(mod+1)/4}$ 并验根。$mod\equiv 1\pmod 4$ 且 $n$ 是非零二次剩余时，随机找 $a$ 使 $a^2-n$ 为二次非剩余。令 $i^2=a^2-n$，则 $(a+i)^{(mod+1)/2}$ 是一个平方根。

**已验证范围：** $0\le n<mod\le 2\times10^9$，扩域乘加用 `i64`。

**常数参考（ms）：** 对 $10^5$ 个随机非零二次剩余求根。

| $mod$ | 方法 | 耗时 |
|:---|:---|:---|
| $998244353$ | Cipolla | $67.3493$ |
| $10^9+7$ | 快速幂 | $14.335$ |

```cpp
mt19937_64 rng(time(0));
int mod;

bool check(int n) {
    return qpow(n, (mod-1)/2) == 1;
}

int cipolla(int n) {
    if (mod == 2 || !n) return n;
    if (mod%4 == 3) {
        int x = qpow(n, (mod+1)/4);
        return x*x%mod == n ? min(x, mod-x) : -1;
    }
    if (!check(n)) return -1;
    int a, i2;
    do {
        a = rng()%mod;
        i2 = (a*a-n+mod)%mod;
        if (!i2) return min(a, mod-a);
    } while (check(i2));

    auto mul = [&](pii x, pii y) -> pii {
        return {(x[0]*y[0]+x[1]*y[1]%mod*i2)%mod,
                (x[0]*y[1]+x[1]*y[0])%mod};
    };
    pii ans = {1, 0}, b = {a, 1};
    for (int t = (mod+1)/2; t; t/=2) {
        if (t%2) ans = mul(ans, b);
        b = mul(b, b);
    }
    return min(ans[0], mod-ans[0]);
}
```
