# Pohlig–Hellman

> **用途：** `ln(a)` 求 $g^x\equiv a\pmod{mod}$ 的最小非负解，$a=0$ 时返回 $-1$。适用于 $mod-1$ 的质因子都较小的情况。
>
> **复杂度：** 单次 $O(\sum_i e_i(p_i+\log mod))$，额外空间 $O(1)$。
>
> **依赖：** `qpow`。
>
> **使用条件：** 换质数模数时，更新原根 `g` 和 $mod-1=\prod p_i^{e_i}$ 的分解 `factor`。

**逐位求解：** 设 $\varphi=mod-1$，$x=s+\mathrm{pw}\cdot t$。从 $a$ 中除去已求出的 $g^s$ 后，有

$$A=a^{\varphi/(\mathrm{pw}\cdot p)}\equiv (g^{\varphi/p})^t=B^t\pmod{mod}.$$

从 $1$ 开始连乘 $B$ 到 $A$，次数就是下一位 $t\bmod p$。

**已验证范围：** 模乘用 `i64`，$0\le a<mod\le 3\times10^9$。

**常数参考：** $mod=998244353$，$g=3$，对 $10^5$ 个随机非零余数求离散对数耗时 $105.8887\,\mathrm{ms}$。

```cpp
const int mod = 998244353, phi = mod-1;
const int g = 3; // 原根
const pii factor[] = {{17, 1}, {7, 1}, {2, 23}}; // mod-1

int ln(int a) {
    if (!a) return -1;
    int s = 0, pw = 1, w = qpow(g, mod-2);
    for (auto [p, e] : factor) {
        int B = qpow(g, phi/p);
        for (int i = 0; i < e; i++) {
            int A = qpow(a, phi/(pw*p));
            for (int v = 1; v != A; v = v*B%mod) {
                s += pw, a = a*w%mod;
            }
            pw *= p, w = qpow(w, p);
        }
    }
    return s;
}
```
