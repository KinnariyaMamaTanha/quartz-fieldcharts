# Fieldcharts for Quartz

Quartz 5.6 的本地转换插件，与 [Obsidian Fieldcharts](https://github.com/KinnariyaMamaTanha/obsidian-fieldcharts) 使用相同的图表语法和渲染器。运行时打包在站内，只有图表接近视口时才触发加载。

## 安装

在 Quartz 仓库内新建 `quartz/plugins/fieldcharts/`。将 index.ts 和 loader.json 放入其中，将 fieldcharts.js 放入 `quartz/static/`。这三个文件已构建好，无需在站点安装 D3。

在 quartz.ts 顶部加入以下导入。

```ts
import { Fieldcharts } from "./quartz/plugins/fieldcharts"
```

紧接 `const config = await loadQuartzConfig()` 加入以下语句。转换器在代码高亮前识别 chart 代码块。

```ts
config.plugins.transformers.unshift(Fieldcharts())
```

运行 `npx quartz build --serve` 预览。使用站点子路径时，加载器读取 Quartz 的 data-basepath。

## 在 Markdown 中绘图

在 Obsidian 阅读视图或实时预览中使用以下代码块。Quartz 会呈现同一张图。示例数据仅用于演示。

```chart
type: line
title: Training loss
x: Step
y: Loss
series:
  - name: A
    data: [1, 0.75, 0.58, 0.46]
  - name: B
    data: [1, 0.67, 0.44, 0.32]
```

```chart
type: scatter
title: 吞吐量
x: batch
y: tokens/s
data: [[1, 80], [2, 136], [4, 203], [8, 246]]
```

```chart
type: bar
title: 评测结果
y: Score
data: [[Base, 61], [SFT, 72], [RL, 79]]
```

图例按钮控制系列显示，滚轮缩放横轴，拖动平移，悬停读取各系列在最近横坐标处的数值。点击「重置视图」恢复初始范围。

数据可用数字列表、二元组列表，或对象列表。数字列表从 0 开始编号。对象列表用 x 和 y 指定字段名。类别横轴建议各组按相同顺序提供标签。数据直接写在 YAML 或 JSON 中，无需远程脚本，不支持执行笔记中的 JavaScript。

## 开发

使用 Node 22 和 npm。在仓库根目录运行 `npm ci`、`npm test`、`npm run build`。两端的 chart.js 保持相同，使用按模块打包的 D3，数据绘制到 Canvas，坐标轴通过 SVG 渲染。图表使用 Shadow DOM 隔离主题样式，随容器宽度变化。第三方依赖许可见 THIRD_PARTY_NOTICES.txt。
