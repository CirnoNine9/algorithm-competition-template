# FWT：OR、AND、XOR 卷积

> **用途：** 计算按位 OR、AND 或 XOR 卷积。把 `a[i]*b[j]` 加到下标 `i|j`、`i&j` 或 `i^j` 对应的位置。

`mod` 是模数，输入系数须在 $[0,mod)$。长度补到能容纳较长输入的最小二次幂 $n$，至少为 $1$；补上的系数为 $0$。单独做变换时，也会把传入的数组补到二次幂。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `fwt<0>(a, type)` | 原地做 OR 变换 | $O(n\log n)$ | 正变换传 `1`，逆变换传 `-1` |
| `fwt<1>(a, type)` | 原地做 AND 变换 | $O(n\log n)$ | 正变换传 `1`，逆变换传 `-1` |
| `fwt<2>(a, type)` | 原地做 XOR 变换 | $O(n\log n)$ | 正变换传 `1`，逆变换传 `(mod+1)/2`；做逆变换时模数必须是奇数 |
| `a \| b` | 求 OR 卷积 | $O(n\log n)$ | 奇数、偶数模数均可 |
| `a & b` | 求 AND 卷积 | $O(n\log n)$ | 奇数、偶数模数均可 |
| `a ^ b` | 求 XOR 卷积 | $O(n\log n)$ | 模数为奇数，允许合数 |

主板支持 $2\le mod\le 3\times10^9$，点值相乘用 `i64`；卷积空间 $O(n)$。XOR 逆变换在蝶形做完后统一乘 $n^{-1}$。

**OR：** $\operatorname{FWT}(a)_i=\sum_{j:\;i\mid j=i}a_j$。

**AND：** $\operatorname{FWT}(a)_i=\sum_{j:\;i\mathbin{\&}j=i}a_j$。

**XOR：** $\operatorname{FWT}(a)_i=\sum_{j:\;i\circ j=0}a_j-\sum_{j:\;i\circ j=1}a_j$，其中 $i\circ j=\operatorname{popcount}(i\mathbin{\&}j)\mathbin{\&}1$。

```cpp
template<int op>
void fwt(vector<int> &a, int type) {
    int n = 1, md = mod;
    while (n < (int)a.size()) n *= 2;
    a.resize(n);
    for (int k = 1; k < n; k *= 2) {
        for (int i = 0; i < n; i += k*2) {
            for (int j = i; j < i+k; j++) {
                int &x = a[j], &y = a[j+k];
                if constexpr (op == 2) {
                    int sum = x+y, dif = x-y;
                    x = sum >= md ? sum-md : sum;
                    y = dif < 0 ? dif+md : dif;
                } else if constexpr (op == 0) (y += x*type+md) %= md;
                else (x += y*type+md) %= md;
            }
        }
    }
    if constexpr (op == 2) {
        if (type == 1) return;
        int mul = 1;
        for (int k = n; k > 1; k /= 2) (mul *= type) %= mod;
        for (auto &x : a) (x *= mul) %= mod;
    }
}

vector<int> bitConv(vector<int> a, vector<int> b, void f(vector<int> &, int), int inv) {
    a.resize(max(a.size(), b.size())), b.resize(a.size());
    f(a, 1), f(b, 1);
    for (int i = 0; i < (int)a.size(); i++) (a[i] *= b[i]) %= mod;
    f(a, inv);
    return a;
}
vector<int> operator|(vector<int> a, vector<int> b) { return bitConv(move(a), move(b), fwt<0>, -1); }
vector<int> operator&(vector<int> a, vector<int> b) { return bitConv(move(a), move(b), fwt<1>, -1); }
vector<int> operator^(vector<int> a, vector<int> b) { return bitConv(move(a), move(b), fwt<2>, (mod+1)/2); }
```

## 偶数模数的 XOR 卷积

把两个数组补到同一个长度 $n$，取 $M=n\cdot mod$。在模 $M$ 下分别做 `fwt<2>(a, 1)`、`fwt<2>(b, 1)`，点值相乘后再用 `fwt<2>(c, 1)` 变换乘积 `c`。三次都不归一，最后把各项的非负余数直接除以 $n$，得到模 $mod$ 的答案。

要求 $mod\ge 2$、$n\cdot mod\le 2^{62}$。蝶形用 `i64` 做加减，点值相乘用 `i128`。
