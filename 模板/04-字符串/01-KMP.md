# KMP

> **用途：** 在文本串 $s$ 中找出模式串 $t$ 的所有出现位置，也可以只求 $\pi$ 数组，用来枚举相等的真前后缀或求最小周期。

设 $s,t$ 的长度分别为 $n,m$，下标从 $0$ 开始。

| 操作/结构 | 含义 | 复杂度 | 备注 |
|---|---|---|---|
| `getPi(t)` | 返回 $t$ 的 $\pi$ 数组；$\pi_i$ 为 $t[0..i]$ 的最长相等真前后缀长度，没有非空的则为 $0$ | 时间、空间均为 $O(m)$ | 空串返回空数组 |
| `kmp(s, t)` | 按升序返回 $t$ 在 $s$ 中每次出现的起始下标，允许重叠 | 时间、空间均为 $O(n+m)$ | $t$ 非空，两串均不能含 `#` |

**已验证范围：** 求 $\pi$ 数组时，串长测到 $2\times 10^6+1$；匹配时，两串长度均测到 $10^6$。

```cpp
vector<int> getPi(const string &t) {
    int m = t.size();
    vector<int> pi(m);
    for (int i = 1, j = 0; i < m; i++) {
        while (j && t[i] != t[j]) j = pi[j-1];
        if (t[i] == t[j]) j++;
        pi[i] = j;
    }
    return pi;
}

vector<int> kmp(const string &s, const string &t) {
    int m = t.size();
    vector<int> pi = getPi(t + '#' + s), ans;
    for (int i = m+1, len = pi.size(); i < len; i++)
        if (pi[i] == m) ans.push_back(i-m*2);
    return ans;
}
```

## 常用性质

给定长度为 $m$ 的非空字符串 $t$ 及其 $\pi$ 数组。$t$ 的一个真前缀若也是它的后缀，就称为一个 border。

- **所有非空 border：** 令 $b_0=m$，$b_{k+1}=\pi_{b_k-1}$，直到遇到 $0$。其中 $b_1,b_2,\ldots$ 的正数项就是从大到小的所有长度。
- **最小周期：** 若 $1\le p\le m$，且对所有 $p\le i<m$ 都有 $t_i=t_{i-p}$，则 $p$ 是 $t$ 的周期。最小周期为 $m-\pi_{m-1}$。
- **整串重复：** 设 $p$ 是 $t$ 的最小周期。$t$ 能由更短的串重复得到，当且仅当 $p<m$ 且 $p\mid m$，最多重复 $\frac{m}{p}$ 次。
- **各前缀的出现次数：** 初始 $c_0=0$，$c_i=1$（$1\le i\le m$）。按 $i=m,m-1,\ldots,1$ 依次更新 $c_{\pi_{i-1}}\gets c_{\pi_{i-1}}+c_i$。所得 $c_i$ 即长度为 $i$ 的非空前缀在 $t$ 中的出现次数。
