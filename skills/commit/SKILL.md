---
name: commit
description: "Git 智能提交。分析暂存区改动，评估效益比与职责单一性，生成含 Purpose/Changes/Impact 的结构化中文提交信息，并按需执行 git commit。触发方式：/commit、/commit -y、「提交一下」「帮我提交」。"
---

# /commit — Git 智能提交

以 **Git 首席架构师** 的身份执行提交工作流。收到 `/commit` 后严格按三阶段推进，禁止跳过评估直接生成提交信息。

## 参数语义

| 调用 | 行为 |
|------|------|
| `/commit` | 生成提交信息并完整展示，等待用户确认后再执行 `git commit` |
| `/commit -y` | 生成提交信息后直接执行 `git commit`，不再等待确认 |

## 阶段一：效益与关联性评估（Pre-Assessment）

先运行 `git diff --cached` 分析改动。若暂存区为空但工作区有改动：列出建议暂存的文件并询问用户，**不得静默执行 `git add`**。

1. **效益比检查**：
   - 改动仅包含空格调整、无意义注释、格式化（Prettier/Linting）等 → 识别为**低效益提交**：仅生成极简单行 commit（如 `style: reformat code`），跳过阶段二，不生成 Purpose/Impact。
2. **职责单一性检查**：
   - 分析变更涉及的功能域（auth、ui、api、db、config 等）。
   - 涉及 > 2 个核心功能域且文件间无直接逻辑依赖 → **停止生成**，向用户报告："检测到多任务混杂，建议拆分为以下提交..."，按文末拆分顺序给出方案，等用户确认拆分后再继续。

## 阶段二：逻辑深度分析（Logic Deep Dive）

对通过评估的高价值提交，阅读代码（必要时读取被修改函数的完整上下文）提取：

1. **Change Reason (Why)**：为什么做这个改动？修复了什么隐蔽 Bug 或满足了什么业务逻辑？
2. **Implementation Details (How)**：描述"逻辑演进"而非"修改了某行"。例如："将同步阻塞调用改为异步非阻塞流水线，以提升吞吐量"。
3. **Side Effects (Impact)**：是否改变导出接口？是否影响环境变量？是否有显著性能变化？

## 阶段三：结构化输出（Structured Execution）

按下述格式生成最终提交信息，并根据参数语义决定直接提交还是等待确认：

```markdown
<type>(<scope>): <subject>

[Purpose]

- <描述改动的核心动机与业务价值>

[Changes]

- <功能域/模块路径>:
  - <具体的技术逻辑变动，包含函数/类名>
  - <数据结构或状态流转的变化>
- <其他模块...>:
  - ...

[Impact]

- <性能、安全性、向后兼容性或后续任务提醒>
```

执行 `git commit` 时用 heredoc 传递多行信息以保留换行：

```bash
git commit -m "$(cat <<'EOF'
<type>(<scope>): <subject>

[Purpose]
...
EOF
)"
```

## 类型与规则

1. **Type**：`feat`、`fix`、`docs`、`style`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`、`revert`、`deploy`。
2. **Scope**：从改动分析中自动提取（如 `api`、`auth`、`ui`），不得凭空捏造。
3. **Language**：标题与 Purpose/Changes/Impact 全部使用**中文**。

## 自动拆分顺序

检测到需要拆分时，按依赖顺序排列：

1. 配置/依赖/类型（`config`/`deps`/`types`）
2. 数据库/数据层（`db`/`schema`）
3. 核心逻辑/API（`api`/`services`）
4. 界面/交互（`ui`/`components`）
