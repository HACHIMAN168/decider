# TECH_DESIGN.md — 随机决策器技术设计

## 1. 技术选型
- 纯静态 Web 应用：`index.html` + `css/style.css` + 原生 JS（ES2017+），无框架、无构建步骤、无第三方依赖。
- 双 `script defer` 加载（多模块文件），按职责拆分小文件，不引入模块打包器。
- 数据持久化：`localStorage`（无后端约束下唯一合理选择）。

## 2. 文件结构
```
index.html       页面骨架：模式选项卡、选项区、快捷配置区、决策区（快速/转盘/硬币）、历史区
css/style.css    全部样式 + 响应式媒体查询
js/storage.js    localStorage 封装：读写、校验、版本化 key
js/random.js     权重随机算法 + 输入规范化
js/wheel.js      转盘画布绘制（扇形 ∝ 权重）+ requestAnimationFrame 缓动旋转
js/coin.js       硬币 CSS 3D 翻转动画（累积旋转角 + transitionend/超时收尾）
js/app.js        应用状态、渲染、事件绑定
```

## 3. 数据模型（localStorage）
采用带版本号前缀的 key，便于未来迁移：
- `decider.options.v1` → `Option[]`
- `decider.history.v1` → `HistoryRecord[]`
- `decider.sets.v1` → `ConfigSet[]`（上限 50 条）

```js
Option        = { id: string, text: string, weight: number }   // weight 正整数，默认 1
HistoryRecord = { id: string, time: number, optionText: string, weight: number }
ConfigSet     = { id: string, name: string, mode: 'quick'|'wheel'|'coin',
                  options: Option[], createdAt: number }       // 选项快照，载入时深拷贝
```

约定：
- `time` 存 `Date.now()`，展示时格式化（如 `YYYY-MM-DD HH:mm`）。
- 历史记录**快照**选项文本与权重（选项后续可被删除/修改，历史不随之变化）。
- 校验规则：启动时 `JSON.parse` 失败或结构不符 ⇒ 重置为空数组并继续，不阻塞使用；单条字段非法则丢弃该条。
- 历史上限 500 条，超出时丢弃最旧记录（防止塞满 localStorage）。
- 每次变更立即 `setItem` 写入（数据量小，无需防抖；写失败捕获后提示）。

## 4. 权重随机算法
每次点击决策执行一次"有放回"加权抽样，只输出一个结果：

```js
function weightedPick(options) {
  const total = options.reduce((s, o) => s + normalizeWeight(o.weight), 0);
  if (total <= 0) return null;                    // 无有效权重，上层应已禁用按钮
  let r = Math.random() * total;
  for (const o of options) { r -= normalizeWeight(o.weight); if (r < 0) return o; }
  return options[options.length - 1];             // 浮点兜底
}
```

- 权重规范化 `normalizeWeight`：非正整数（空、0、负数、NaN、小数向下取整）一律显示为 1 并按 1 参与计算；极端大值（> Number.MAX_SAFE_INTEGER）钳制。
- 复杂度 O(n)，选项量级小，无需累积区间 + 二分。

## 5. UI 结构与交互
布局自上而下单列：**模式选项卡 → 选项区 → 快捷配置区 → 决策区 → 历史区**。

### 模式选项卡
- 分段式控件「快速决策 / 转盘决策 / 硬币决策」，当前模式高亮。
- 三种模式共用同一选项列表；切换只重渲染决策区对应容器，不影响选项与历史。

### 选项区
- 顶部工具栏：单条添加 = 文本框 + 权重输入框（number，min=1）+「添加」按钮；「批量添加」以行内展开的 textarea 呈现（每行一个选项，权重默认 1），**不用弹窗**。
- 选项列表每行：文本输入框（失焦/回车保存，实时编辑）、权重输入框（失焦即保存并即时生效）、「删除」按钮。
- 「清空全部」按钮：调用原生 `confirm()`（移动端亦可用）确认后清空。
- 空状态：无选项时显示「暂无选项，请先添加」。
- 选项/权重变更后同步重绘转盘与硬币文案（`refreshWheel` / `refreshCoin`）。

### 快捷配置区
- 「保存配置」：行内展开命名输入框（默认名「配置 N」），保存 = 当前选项快照 + 当前模式；选项为空或名称为空时 toast 提示。
- 列表每行：名称、模式标签 + 选项数、「使用」/「删除」按钮。
- 「使用」：`confirm()` 确认后以快照深拷贝替换当前选项并切换到配置模式，同时隐藏各模式遗留结果。
- 「清空全部」：`confirm()` 确认。所有操作即时持久化。

### 决策区（三种模式）
- **快速决策**：大号主按钮「开始决策」，无选项时禁用。点击后 `weightedPick` → 结果区放大展示选中文本与权重徽标 → 追加历史。
- **转盘决策**：canvas 绘制转盘，扇形角度 ∝ 权重；顶部 CSS 三角指针；无选项时隐藏转盘显示空状态。点击「开始转动」：先 `weightedPick` 确定结果，再以 easeInOutCubic 旋转 3.4s（4~6 整圈）精确停在目标扇形中心，动画期间按钮禁用；结束后展示结果并追加历史。high-DPI 缩放绘制，窗口 resize 重绘。
- **硬币决策**：选项恰好 2 个时硬币两面显示两选项文案；否则显示「硬币决策需要恰好 2 个选项（当前 N 个）」并隐藏硬币、禁用按钮。点击「抛硬币」：Math.random 公平 50/50 定面，CSS 3D 翻转 5~7 圈（1.5s）定格于目标面（`transitionend` + 超时双保险收尾，期间防连点）；结束后展示结果并追加历史。文案超 14 字截断加省略号。
- 三种模式结果区文案同一套样式（`result` / `result-badge`），历史写入统一走 `recordDecision`。

### 历史区
- 倒序列表（最新在上），每条显示：格式化时间、选项文本、权重。
- 每条含「删除」按钮（`confirm()` 确认）；顶部「清空全部」（`confirm()` 确认）。
- 空状态：「暂无历史记录」。

### 删除确认
- 所有破坏性操作统一走原生 `confirm()`，无自定义弹窗 —— 满足"无冗余弹窗 + 删除需确认"。

## 6. 渲染与性能
- 无框架，手动 DOM：提供 `renderOptions()` / `renderHistory()` 两个渲染入口，变更只重渲对应区块。
- 列表重渲使用 `DocumentFragment` 一次性插入；历史 ≤500 条，重渲开销可忽略。
- 权重输入失焦保存，不逐键写存储，保证输入流畅无卡顿。

## 7. 响应式与移动端
- `<meta name="viewport" content="width=device-width, initial-scale=1">`。
- 基准断点 `max-width: 768px`：输入框与按钮全宽、行内控件换行堆叠、历史记录纵向流式列表。
- 触控区域：移动端按钮/输入框高度 ≥44px，删除按钮带足够内边距，防误触。
- 横竖屏：布局全部为纵向自适应（flex 布局 + `flex-wrap` + 百分比/`min()` 单位），旋转不依赖固定宽度，不做强制横屏。
- 选项文本超长：`word-break: break-all` / `overflow-wrap` 处理，不破坏布局。

## 8. 兼容性与边界情况
- 仅使用标准 API：`localStorage`、`confirm`、`Date`、`Array` 方法；兼容 Chrome/Edge/Firefox 最新版。
- 重复选项文本：允许多条共存（各自独立条目，不合并）。
- localStorage 写入失败（隐私模式/配额满）：捕获异常并提示「保存失败，更改可能不会保留」。
- 空文本选项：添加与编辑时 trim 后为空 ⇒ 拒绝添加/恢复原值。

## 9. 验证方式
无测试框架、无 CI（纯静态）：
- 手工清单：添加（单条/批量）→ 编辑 → 删除 → 清空；三种模式分别决策 → 结果 → 历史生成；刷新页面后选项/历史/配置保留；删历史单条/清空；配置保存 → 载入（选项 + 模式恢复）→ 删除 → 清空。
- 权重冒烟测试：临时给 A 权重 1、B 权重 9，快速决策与转盘各连点约 20 次，B 出现次数应显著多于 A；转盘落点扇形与结果文案一致。
- 硬币：2 个选项时两面文案正确、结果只出现二者之一；1 个或 3 个选项时出现提示且按钮禁用。
- 响应式验证：DevTools 设备模拟核对 375px 竖屏、横屏、桌面三态无错乱；Firefox/Chrome/Edge 各过一遍核心流程。
- 边界：0 个选项点决策（按钮应禁用）；权重输入 0/负数/空（按 1 处理）；超长文本不破版；转盘文字过长截断；翻转/旋转动画期间按钮不可重复触发。