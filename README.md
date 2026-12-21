<p align="center">
  <img src="contest-art.svg" width="360" alt="">
</p>

<h1 align="center">算法竞赛模板</h1>

<p align="center">
  <strong><a href="https://cirnonine9.github.io/algorithm-competition-template/">在线查阅</a></strong>　·　
  <a href="https://github.com/CirnoNine9/algorithm-competition-template/releases/latest">A4 打印版</a>　·　
  <a href="模板/README.md">完整目录</a>　·　
  <a href="org.cpp">C++ 骨架</a>
</p>

哼哼，咱可是幻想乡最强的算法选手！⑨

「那你倒是把刚才那道题过了呀。」

……等咱翻一下板子。

这里收着咱打 ICPC / CCPC 用的板子。比赛时要照着敲，能少写一行就少写一行！容易忘的条件、要改的常量，咱都记在旁边了。有些板子还测了耗时，方便估一估能不能卡过去。

## 板子速查

记得名字就直接点算法。只记得「好像是个图论」的话，点左边的分类慢慢找吧。

| 分类 | 篇数 | 常用模板 |
| :--- | ---: | :--- |
| [数论](模板/01-数论/README.md) | 13 | [组合数与逆元](模板/01-数论/01-组合数与O1逆元.md) · [EXCRT](模板/01-数论/04-EXGCD与EXCRT.md) · [杜教筛](模板/01-数论/08-杜教筛.md) · [Min_25筛](模板/01-数论/11-Min25筛.md) |
| [计算几何](模板/02-计算几何/README.md) | 7 | [点与凸包](模板/02-计算几何/01-点与凸包.md) · [圆](模板/02-计算几何/05-圆.md) · [半平面交](模板/02-计算几何/06-半平面交.md) · [Delaunay 三角剖分](模板/02-计算几何/07-Delaunay三角剖分.md) |
| [数据结构](模板/03-数据结构/README.md) | 8 | [线段树](模板/03-数据结构/02-线段树.md) · [Treap](模板/03-数据结构/03-Treap.md) · [树链剖分](模板/03-数据结构/06-树链剖分.md) · [LCT](模板/03-数据结构/07-Link-Cut-Tree.md) · [点分治](模板/03-数据结构/08-点分治.md) |
| [字符串](模板/04-字符串/README.md) | 2 | [KMP](模板/04-字符串/01-KMP.md) · [后缀自动机](模板/04-字符串/02-后缀自动机.md) |
| [图论与网络流](模板/05-图论与网络流/README.md) | 11 | [强连通分量](模板/05-图论与网络流/01-强连通分量.md) · [2-SAT](模板/05-图论与网络流/04-2-SAT.md) · [Dinic](模板/05-图论与网络流/05-Dinic最大流.md) · [上下界流](模板/05-图论与网络流/07-有上下界流.md) · [最小费用流](模板/05-图论与网络流/08-最小费用流.md) |
| [多项式](模板/06-多项式/README.md) | 27 | [FFT](模板/06-多项式/02-FFT.md) · [NTT](模板/06-多项式/04-NTT-卡常版.md) · [FWT](模板/06-多项式/09-FWT.md) · [多点求值](模板/06-多项式/20-多点求值.md) · [线性递推](模板/06-多项式/26-常系数齐次线性递推.md) |
| [杂项](模板/07-杂项/README.md) | 5 | [i128](模板/07-杂项/01-i128重载.md) · [自适应辛普森](模板/07-杂项/02-自适应辛普森.md) · [Fraction](模板/07-杂项/04-Fraction库.md) · [math](模板/07-杂项/05-math库常用函数.md) |

## 咱平时这么用

- **找板子**　在网页版按 <kbd>/</kbd> 搜索，↑ ↓ 选一下，回车就到啦。
- **抄代码**　咱的 [org.cpp](org.cpp) 里，`int` 是 `long long`，`pii` 是 `array<int, 2>`。要是你习惯写 `p.first`，到咱这儿得写 `p[0]` 哦。
- **多项式全家桶**　抄个多项式还得一路往前翻？咱也嫌麻烦！网页版的多项式分类页可以一键复制 `Poly`，常用的板子已经按依赖顺序排好啦。

## 没网怎么办？

赛前去 [Releases](https://github.com/CirnoNine9/algorithm-competition-template/releases/latest) 下载 A4 打印版。咱攒一阵子才发一版，刚改过的板子记得看网页。

想把网页也揣走的话，装好 Node.js，在仓库根目录跑一下这条命令就行。

```sh
npx --yes tsx build_html.ts
```

把整个 `output/html/` 文件夹拷走，双击里面的 `index.html`，没网也能查。

祝你一发 AC！咱去看看刚才那题……谁把多测读成单测啦？！

---

**CirnoNine**　·　[Codeforces](https://codeforces.com/profile/CirnoNine) · [AtCoder](https://atcoder.jp/users/CirnoNine) · [洛谷](https://www.luogu.com.cn/user/1434254) · [牛客竞赛](https://ac.nowcoder.com/acm/contest/profile/115253116)
