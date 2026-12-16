# EXGCD 与 EXCRT

> **用途：** EXGCD 解 $ax+by=c$，EXCRT 合并 $n$ 个同余式 $x\equiv r_i\pmod{m_i}$，模数可以不互质。
>
> **记号：** `a[i]` 按 `{模数, 余数}` 存，余数可以为负。$V$ 为输入数的最大绝对值。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `exgcd(a, b, x, y)` | 返回 $g=\gcd(a,b)$，并求出 $ax+by=g$ 的一组解 | $O(\log V)$ | $a,b$ 不同时为 $0$ |
| `excrt(a)` | 返回最小非负解 | $O(n\log V)$ | 无解返回 $-1$，空方程组返回 $0$ |

**EXGCD：** 若 $g\nmid c$ 则无解。将 $x,y$ 分别乘 $c/g$ 得到特解 $(x_0,y_0)$，通解为

$$x=x_0+k\frac b g,\qquad y=y_0-k\frac a g,\qquad k\in\mathbb Z.$$

**EXCRT：** 已有解 $x=R+Mt$，代入下一式得 $Mt\equiv r-R\pmod m$。合并后 $M$ 为已处理模数的最小公倍数，最终通解为 $x=R+kM$。

**已验证范围：** $|a|,|b|,|c|,|r_i|\le 10^{18}$，$1\le m_i\le M\le 10^{18}$，$n\le 10^6$。求特解时乘 $c/g$ 和合并时的 `x*(d/g)` 用 `i128`。

**常数参考（ms）：**

| 操作 | 输入 | 耗时 |
|:---|:---|:---|
| `exgcd` 调用 $10^5$ 次 | $a,b$ 在 $[1,10^{18}]$ 内随机 | $14.7284$ |
| `excrt` 合并 $10^5$ 组 | 每组 $2$ 式，$m_i\le 10^9$，有解 | $8.8412$ |
| `excrt` 合并 $1$ 组 | $10^6$ 式，$m_i\mid 10^{18}$，有解 | $4.455$ |

```cpp
using i128 = __int128;

int exgcd(int a, int b, int &x, int &y) {
    int u = 0, v = 1;
    x = 1, y = 0;
    while (b) {
        int c = a/b;
        a -= b*c, x -= u*c, y -= v*c;
        swap(a, b), swap(x, u), swap(y, v);
    }
    if (a < 0) a = -a, x = -x, y = -y;
    return a;
}

// a[i] = {模数, 余数}
int excrt(const vector<pii> &a) {
    if (a.empty()) return 0;
    auto [M, R] = a[0];
    R %= M;
    if (R < 0) R += M;
    for (int i = 1; i < (int)a.size(); i++) {
        auto [m, r] = a[i];
        int x, y, d = r-R;
        int g = exgcd(M, m, x, y);
        if (d%g) return -1;
        if (g == m) continue;
        m /= g;
        x = (i128)x*(d/g)%m;
        if (x < 0) x += m;
        R += M*x, M *= m;
    }
    return R;
}
```
