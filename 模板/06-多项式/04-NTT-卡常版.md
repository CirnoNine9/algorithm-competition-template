# NTT：卡常版

> **用途：** 计算 $A(x)B(x)\bmod 998244353$。系数从常数项开始存，取值在 $[0,mod)$。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `ntt(A, n, op)` | 原地变换，$n=\lvert A\rvert$ | $O(n\log n)$ | $n$ 为 $2$ 的非负整数次幂；$op=1$ 正变换，$op=-1$ 逆变换 |
| `A *= B`、`A * B` | 长度为 $n,m$ 的两个多项式相乘 | $O((n+m)\log(n+m))$ | 任一输入为空则结果为空 |

依赖 `inv`；正变换按下标的二进制位逆序输出，逆变换直接用这一顺序。

令 $D=2^{64}$，旋转因子 $w$ 存为 $\lceil wD/mod\rceil$。`fix` 把乘积校正成标准编码，`dec` 把蝶形的加减和还原为 $[0,mod)$ 中的系数。编码的加减乘按 `u64` 回绕；`dec` 加上 $2^{32}$ 后才升为 `u128` 乘 $mod$ 取高位。逆变换中未还原的和保持在 $[0,2mod)$。根表按需扩至最大变换长度的一半。

$\min(n,m)\le64$ 时，从高次到低次原地求各项，每累加至多 $16$ 个乘积取模一次。其余设 $n+m-1=L+d$，$L$ 为严格小于结果长度的最大二次幂。若 $\min(n,d)+\min(m,d)-1\le L/2$，两边先折回长度 $L$ 做循环卷积。只取两边末尾至多 $d$ 项做小卷积，即可求出全卷积最高 $d$ 项；从循环卷积的前缀减掉这些项，再接回末尾。

**已验证范围：** $mod=998244353$。变换长度为 $2^k$，$0\le k\le23$；非空卷积要求 $n+m-1\le2^{23}$。

**常数参考（ms）：** 两个不同的等长多项式相乘。

| $n=m$ | 主变换长度 | 耗时 |
|:---|:---|:---|
| $10^5$ | $2^{18}$ | $5.3737$ |
| $131100$ | $2^{18}$ | $5.3694$ |
| $131400$ | $2^{18}$ | $5.3569$ |
| $524340$ | $2^{20}$ | $22.5755$ |
| $10^6$ | $2^{21}$ | $49.5715$ |

```cpp
void ntt(vector<int> &A, int n, int op) {
    using u64 = unsigned long long;
    using u128 = unsigned __int128;
    const u64 one = ~0ull/mod+1;
    auto fix = [](u64 x) { return x-(x*mod)/mod; };
    auto dec = [](u64 x) -> int { return u128(x+(1ull<<32))*mod>>64; };
    static vector<u64> rt{one};
    int m = rt.size();
    if (m < n/2) rt.resize(n/2);
    for (; m < n/2; m *= 2) {
        int w = 31;
        for (int j = m; j < (1<<21); j *= 2) w = w*w%mod;
        for (int i = 0; i < m; i++) rt[i+m] = fix(rt[i]*w);
    }
    int odd = __lg(n)%2;
    if (op == 1) {
        if (odd) for (int i = 0; i < n/2; i++) {
            int x = A[i], y = A[i+n/2];
            A[i] = dec((x+y)*one), A[i+n/2] = dec((x-y)*one);
        }
        for (int p = (odd ? n/2 : n)/4; p; p /= 4) {
            for (int s = 0, off = 0; off < n; s++, off += 4*p) {
                u64 w2 = rt[s], w1 = rt[2*s], wi = rt[2*s+1];
                for (int i = off; i < off+p; i++) {
                    u64 a0 = A[i]*one, a2 = A[i+2*p]*w2;
                    int a1 = A[i+p], a3 = dec(A[i+3*p]*w2);
                    u64 s13 = (a1+a3)*w1, d13 = (a1-a3)*wi;
                    A[i] = dec(a0+a2+s13);
                    A[i+p] = dec(a0+a2-s13);
                    A[i+2*p] = dec(a0-a2+d13);
                    A[i+3*p] = dec(a0-a2-d13);
                }
            }
        }
    } else {
        for (int p = 1; p <= n/4; p *= 4) {
            for (int s = 0, off = 0; off < n; s++, off += 4*p) {
                u64 w2 = rt[s], w1 = rt[2*s], wi = rt[2*s+1];
                for (int i = off; i < off+p; i++) {
                    int a0 = A[i], a1 = A[i+p], a2 = A[i+2*p], a3 = A[i+3*p];
                    int s01 = a0+a1, s23 = a2+a3;
                    u64 d01 = (a0-a1)*w1, d23 = (a2-a3)*wi;
                    A[i] = s01+s23-((s01+s23)>>30)*mod;
                    A[i+p] = dec(d01+d23);
                    A[i+2*p] = dec((s01-s23)*w2);
                    A[i+3*p] = dec(dec(d01-d23)*w2);
                }
            }
        }
        u64 iv = fix(one*inv(n));
        if (odd) for (int i = 0; i < n/2; i++) {
            int x = A[i], y = A[i+n/2];
            A[i] = dec((x+y)*iv), A[i+n/2] = dec((x-y)*iv);
        } else for (auto &x : A) x = dec(x*iv);
        reverse(A.begin()+1, A.end());
    }
}

void operator*=(vector<int> &A, vector<int> B) {
    int n = A.size(), m = B.size();
    if (!n || !m) return A.clear();
    int need = n+m-1;
    if (min(n, m) <= 64) {
        using u64 = unsigned long long;
        A.reserve(need), A.resize(need);
        for (int k = need-1; k >= 0; k--) {
            int i = max(0ll, k-m+1), end = min(n, k+1);
            u64 sum = 0;
            while (i < end) {
                for (int r = min(i+16, end); i < r; i++) sum += A[i]*B[k-i];
                sum %= mod;
            }
            A[k] = sum;
        }
        return;
    }

    int cnt = 1ll<<__lg(need-1), d = need-cnt;
    vector<int> t;
    int dn = min(n, d), dm = min(m, d);
    if (dn+dm-1 <= cnt/2) {
        A.reserve(need);
        t.assign(A.end()-dn, A.end());
        t *= vector<int>(B.end()-dm, B.end());
        for (int i = cnt; i < n; i++) if ((A[i-cnt] += A[i]) >= mod) A[i-cnt] -= mod;
        for (int i = cnt; i < m; i++) if ((B[i-cnt] += B[i]) >= mod) B[i-cnt] -= mod;
    } else cnt *= 2;

    A.resize(cnt), B.resize(min(m, cnt));
    bool same = equal(B.begin(), B.end(), A.begin())
        && none_of(A.begin()+B.size(), A.end(), [](int x) { return x; });
    if (!same) B.resize(cnt);
    ntt(A, cnt, 1);
    if (!same) ntt(B, cnt, 1);
    auto &C = same ? A : B;
    for (int i = 0; i < cnt; i++) A[i] = A[i]*C[i]%mod;
    ntt(A, cnt, -1);

    A.resize(need);
    if (!t.empty()) for (int i = 0, j = t.size()-d; i < d; i++, j++) {
        if ((A[i] -= t[j]) < 0) A[i] += mod;
        A[cnt+i] = t[j];
    }
}

vector<int> operator*(vector<int> A, vector<int> B) { A *= move(B); return A; }
```
