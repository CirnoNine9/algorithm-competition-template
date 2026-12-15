# NTT：卡常版

> **用途：** 计算 $A(x)B(x)\bmod 998244353$。系数从常数项开始存，取值在 $[0,mod)$。

| 操作 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `ntt(A, n, op)` | 原地变换，$n=\lvert A\rvert$ | $O(n\log n)$ | $n$ 为 $2$ 的非负整数次幂；$op=1$ 正变换，$op=-1$ 逆变换 |
| `A *= B`、`A * B` | 长度为 $n,m$ 的两个多项式相乘 | $O((n+m)\log(n+m))$ | 任一输入为空则结果为空 |

正变换的结果按下标的二进制位逆序存放，逆变换直接使用这个顺序。

**已验证规模** $mod=998244353$。变换长度为 $2^k$，$0\le k\le23$；非空卷积要求 $n+m-1\le2^{23}$。蝶形中间量小于 $4mod^2$，用 `i64`。

$\min(n,m)\le64$ 时直接乘。否则，若 $n+m-1=L+d$，$L$ 是二次幂，$0<d<\min(n,m)$ 且 $d^2\le L$，只做长度 $L$ 的循环卷积。单独算出折回前缀的最高 $d$ 项，从前缀减掉，再放回末尾。

**实测耗时**（ms）两个不同的等长多项式相乘。

| $n=m$ | 变换长度 | 耗时 |
| --- | --- | --- |
| $10^5$ | $2^{18}$ | $8.3985$ |
| $131100$ | $2^{18}$ | $8.7495$ |
| $131400$ | $2^{19}$ | $18.0342$ |
| $524340$ | $2^{20}$ | $38.4565$ |
| $10^6$ | $2^{21}$ | $86.0833$ |

```cpp
void ntt(vector<int> &A, int n, int op) {
    static array<int, 30> root, iroot, rate2, rate3, irate3;
    static bool ok = 0;
    if (!ok) {
        ok = 1;
        root[23] = 31, iroot[23] = inv(root[23]);
        for (int i = 22; i >= 0; i--) root[i] = root[i+1]*root[i+1]%mod, iroot[i] = iroot[i+1]*iroot[i+1]%mod;

        int prod = 1, iprod;
        for (int i = 0; i <= 21; i++) {
            rate2[i] = root[i+2]*prod%mod;
            prod = prod*iroot[i+2]%mod;
        }

        prod = 1, iprod = 1;
        for (int i = 0; i <= 20; i++) {
            rate3[i] = root[i+3]*prod%mod, irate3[i] = iroot[i+3]*iprod%mod;
            prod = prod*iroot[i+3]%mod, iprod = iprod*root[i+3]%mod;
        }
    }

    int h = __lg(n);
    if (op == 1) {
        int len = 0;
        while (len < h) {
            if (h-len == 1) {
                int rot = 1;
                for (int s = 0; s < (1<<len); s++) {
                    int offset = s<<1;
                    int l = A[offset], r = A[offset+1]*rot%mod;
                    A[offset] = l+r < mod ? l+r : l+r-mod;
                    A[offset+1] = l-r >= 0 ? l-r : l-r+mod;
                    rot = rot*rate2[__lg((~s)&(-~s))]%mod;
                }
                len++;
            } else {
                int p = 1<<(h-len-2), rot = 1, imag = root[2];
                for (int s = 0; s < (1<<len); s++) {
                    int rot2 = rot*rot%mod, rot3 = rot2*rot%mod;
                    int offset = s<<(h-len);
                    for (int i = 0; i < p; i++) {
                        int mod2 = mod*mod;
                        int a0 = A[i+offset];
                        int a1 = A[i+offset+p]*rot;
                        int a2 = A[i+offset+2*p]*rot2;
                        int a3 = A[i+offset+3*p]*rot3;
                        int a1na3imag = (a1+mod2-a3)%mod*imag, na2 = mod2-a2;
                        A[i+offset] = (a0+a2+a1+a3)%mod;
                        A[i+offset+p] = (a0+a2+(2*mod2-(a1+a3)))%mod;
                        A[i+offset+2*p] = (a0+na2+a1na3imag)%mod;
                        A[i+offset+3*p] = (a0+na2+(mod2-a1na3imag))%mod;
                    }
                    rot = rot*rate3[__lg((~s)&(-~s))]%mod;
                }
                len += 2;
            }
        }
    } else {
        int ivn = inv(n);
        for (auto &x : A) x = x*ivn%mod;

        int len = h;
        while (len) {
            if (len == 1) {
                int p = n/2;
                for (int i = 0; i < p; i++) {
                    int l = A[i], r = A[i+p];
                    A[i] = l+r < mod ? l+r : l+r-mod;
                    A[i+p] = l-r >= 0 ? l-r : l-r+mod;
                }
                len--;
            } else {
                int p = 1<<(h-len), irot = 1, iimag = iroot[2];
                for (int s = 0; s < (1<<(len-2)); s++) {
                    int irot2 = irot*irot%mod, irot3 = irot2*irot%mod;
                    int offset = s<<(h-len+2);
                    for (int i = 0; i < p; i++) {
                        int a0 = A[i+offset], a1 = A[i+offset+p], a2 = A[i+offset+2*p], a3 = A[i+offset+3*p];
                        int x = (mod+a2-a3)*iimag%mod;
                        A[i+offset] = (a0+a1+a2+a3)%mod;
                        A[i+offset+p] = (a0+mod-a1+x)*irot%mod;
                        A[i+offset+2*p] = (a0+a1+2*mod-a2-a3)*irot2%mod;
                        A[i+offset+3*p] = (a0+2*mod-a1-x)*irot3%mod;
                    }
                    irot = irot*irate3[__lg((~s)&(-~s))]%mod;
                }
                len -= 2;
            }
        }
    }
}

void operator*=(vector<int> &A, vector<int> B) {
    int n = A.size(), m = B.size();
    if (!n || !m) {
        A.clear();
        return;
    }
    if (min(n, m) <= 64) {
        vector<int> C(n+m-1);
        for (int i = 0; i < n; i++) for (int j = 0; j < m; j++) C[i+j] = (C[i+j]+A[i]*B[j])%mod;
        A.swap(C);
        return;
    }

    int cnt = 1<<__lg(n+m-2), d = n+m-1-cnt;
    vector<int> t;
    if (d < min(n, m) && d*d <= cnt) {
        A.reserve(n+m-1), t.resize(d);
        for (int i = n-d; i < n; i++)
            for (int j = cnt-i; j < m; j++) {
                int k = i+j-cnt;
                t[k] = (t[k]+A[i]*B[j])%mod;
            }
    } else cnt <<= 1;

    A.resize(cnt), B.resize(cnt);
    bool same = A == B;
    ntt(A, cnt, 1);
    if (!same) ntt(B, cnt, 1);
    auto &C = same ? A : B;
    for (int i = 0; i < cnt; i++) A[i] = A[i]*C[i]%mod;
    ntt(A, cnt, -1);

    A.resize(n+m-1);
    for (int i = 0; i < (int)t.size(); i++) {
        if ((A[i] -= t[i]) < 0) A[i] += mod;
        A[cnt+i] = t[i];
    }
}

vector<int> operator*(vector<int> A, vector<int> B) {A *= B; return A;}
```
