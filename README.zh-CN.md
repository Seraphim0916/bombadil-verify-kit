<div align="center">

# bombadil-verify-kit

<img src="docs/hero.zh-CN.png" alt="bombadil-verify-kit 用三种方式验证一个四状态计数器：浏览器性质、一定要失败的变异版本，以及 TLA+ 轨迹检查" width="820"/>

[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![node](https://img.shields.io/badge/node-20%2B-4c9aff)](smoke.sh)
[![bombadil](https://img.shields.io/badge/bombadil-0.9.0-4c9aff)](run-headless.sh)

[English](README.md) · [繁體中文](README.zh-TW.md) · **简体中文** · [日本語](README.ja.md) · [한국어](README.ko.md)

</div>

## Bombadil Verify Kit 是什么？

这是一个小而完整的示例，示范怎么替网页 UI 做“拿得出证据”的验证。主角是一个四状态计数器：每点一下就从 0 → 1 → 2 → 3 递增，接着归零。坏掉的实现则会跑出 4。这套工具同时检查两件事：浏览器实际显示的内容，以及一段录下来的事件序列有没有遵守状态转移规则。

你可以把它当成模板：换上自己的页面、性质与事件格式，并维持同样的纪律——一次通过的运行、一次刻意制造的失败，以及一份可以重放的轨迹。

## 快速上手（三条命令）

请在仓库根目录运行。三条命令彼此独立。

| 命令 | 先决条件 | 成功的证据 |
| --- | --- | --- |
| `./smoke.sh` | Node.js 20+ | 在小型 DOM 桩里运行真正的示例页面脚本，拦下两个 UI 变异版本，并检查 JSONL 转换与反例轨迹。 |
| `./run-headless.sh` | Node.js、Bash、Bombadil 0.9.0 与本机的 Chrome | 完整跑完一轮且没有任何违规，并解码出计数到 4 的溢出反例。 |
| `./trace-to-tla/run-tlc.sh` | Node.js 与本机的 `tlc` 命令 | TLC 接受原始轨迹，并报告变异轨迹违反 `Conforms`。 |

- 离线的冒烟测试不需要安装任何东西，它直接运行那些谓词。
- 另外两条命令会动用真正的浏览器与模型检查器，并各自在 `TMPDIR` 下打印证据目录（`Evidence in <dir>`）。把 `TMPDIR` 设成一个已存在的绝对路径，就能指定轨迹与模型检查输出要放在哪里。
- 冒烟测试通过时，最后会有两行 `PASS:`，一行来自变异运行器，一行来自轨迹检查。

## 浏览器性质

[规格文件](web/spec.ts)通过命名动作 `press("advance")` 操作本机的 HTML 文件（[`web/counter.html`](web/counter.html)）。四个线性时序逻辑（LTL）性质定义在 [`web/properties.mjs`](web/properties.mjs)，每个状态都会检查：

| 性质 | 要求 |
| --- | --- |
| `noUncaughtError` | 没有未拦截的异常 |
| `noHttp5xx` | 没有 500 到 599 的 HTTP 状态码 |
| `bounded` | 显示的计数是 0 到 3 的单一数字 |
| `advances` | 按下 `advance` 之后，计数等于 `(前一个值 + 1) % 4` |

HTTP 检查涵盖浏览器的 navigation 与 resource timing 项目所暴露的状态码。这个文件型的示例页面不会发出任何 HTTP 请求，所以冒烟测试会注入合成的状态码，把区间两侧都检查到。在真正的应用里，观测不到或不透明的响应需要另行埋点监测。

[变异运行器](web/mutations.mjs)会在页面副本里拿掉取模运算，让计数器跑到 4。`run-headless.sh` 会分别对正常页面与变异版本运行 Bombadil：

```sh
bombadil browser test --headless --chrome-grant-permissions= --no-screenshots \
  --time-limit 10s --exit-on-violation --output-path "$trace" "$url" "$spec"
bombadil trace --json "$trace" | node web/check-trace.mjs "$kind" "$url" "$rc"
```

无头运行器要求几件事都符合预期：退出状态（正常页面为 0，变异版本为 2）、违规名称 `bounded`、实际出现的值 4，以及至少四次点击的动作覆盖率。崩溃或缺少轨迹都算失败。

## 轨迹一致性

每一行 JSONL 恰好包含 `seq`（从 1 开始）、`event` 与 `count`。以 `open` 从零开始；`add` 让计数加一，`reset` 只有在计数为三时才合法，最后的 `finish` 保留最后一个计数。可以在仓库根目录试试内置的示例。

```sh
node trace-to-tla/trace.mjs sample | node trace-to-tla/trace.mjs check -
node trace-to-tla/trace.mjs mutate trace-to-tla/sample.jsonl | node trace-to-tla/trace.mjs check -
```

第一条命令会打印 `Conforms: 6 states`。第二条命令必须在第 2 行返回 2（`Conforms violated at row 2`）。从 0 直接跳到 3 虽然还在范围内，却违反了转移规则。

`trace.mjs` 有四种操作：

| 操作 | 效果 |
| --- | --- |
| `sample` | 打印内置的六行一致轨迹 |
| `mutate <trace.jsonl>` | 把第一个 `add` 的计数改成 3：数值合法，转移不合法 |
| `check <trace.jsonl>` | 逐行检查；一致时退出码为 0，遇到第一个违规时为 2 |
| `tla <trace.jsonl>` | 替这份轨迹生成 `Observed` TLA+ 模块 |

把文件名换成 `-` 就会改从标准输入读取。格式错误的数据行（未知事件、多余字段、非整数值）或空的轨迹都算错误，退出码为 1。

[TLA+ 模型](trace-to-tla/TraceCheck.tla)会一行一行走过观测到的序列。有限的终止状态是刻意的设计，不变量要求最后必须是 finish 事件。这只能证明“提供的这份轨迹”符合规则。

### 检查真实的录制内容

1. 把 `TraceCheck.tla` 与 `TraceCheck.cfg` 复制到一个空目录。
2. 在那里生成 `Observed.tla`：

   ```sh
   node trace-to-tla/trace.mjs tla recording.jsonl > /path/to/check/Observed.tla
   ```

3. 在该目录运行 TLC：

   ```sh
   tlc -workers 1 -config TraceCheck.cfg TraceCheck.tla
   ```

更改事件格式时，可运行的检查器与模型都要一起调整。内置的示例轨迹是独立生成的，与浏览器探索无关。

## 应用到你自己的应用

利用[验证技能模板](skills/verify-app/SKILL.md)，替你的应用记下一套可重复的流程。模板会带你走过三个阶段：事前检查（只挑一个行为、使用一次性的本机数据、绝不使用已登录的浏览器配置或正式环境网址）、实际操作与查看，以及一份把示例页面与真实应用分开说明的报告。

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `web/counter.html` | 四状态计数器的示例页面 |
| `web/spec.ts` | Bombadil 规格：`press` 动作与四个 LTL 性质 |
| `web/properties.mjs` | 谓词，规格与冒烟测试共用 |
| `web/mutations.mjs` | 变异运行器，供离线检查与无头运行使用 |
| `web/check-trace.mjs` | 解读 `bombadil trace --json` 输出的工具 |
| `trace-to-tla/` | `trace.mjs`、`TraceCheck.tla`、`TraceCheck.cfg`、示例轨迹与 `run-tlc.sh` |
| `skills/verify-app/SKILL.md` | 验证自家应用用的技能模板 |

## 许可证

基于 [MIT](LICENSE) 许可证发布。
