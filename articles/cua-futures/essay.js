const english = document.documentElement.lang === 'en';
const dial = document.querySelector('#dial');
const slider = dial.querySelector('input');
const marks = [...dial.querySelectorAll('button')];
const modes = english ? [
  [0.1, '10 s', 'Reports · One query can occupy the whole ten-second window.'],
  [1, '1 s', 'Tools · Check the plant, then break down yield by shift.'],
  [3, '333 ms', 'Forms · Check focus, type a value, read it back.'],
  [10, '100 ms', 'Dragging · Adjust the drop target as the list scrolls.'],
  [30, '33 ms', 'Sensors · Imagine adjusting a target as the readings change.']
] : [
  [0.1, '10 秒', 'SQL 与报告 · 十秒才更新一次，图中展示十秒内的一轮。'],
  [1, '1 秒', '结构化工具 · 先查工厂，再按班次拆分良率。'],
  [3, '约 333 毫秒', '后台表单 · 检查焦点、填入字段、核对回显。'],
  [10, '100 毫秒', '连续操作 · 拖动文件，随滚动修正落点。'],
  [30, '约 33 毫秒', '机器反馈 · 设想按传感器反馈更新目标。']
];

function draw() {
  const index = slider.valueAsNumber;
  const [hz, interval, label] = modes[index];
  slider.setAttribute('aria-valuetext', hz + (english ? ' Hz. ' : ' Hz，') + label);
  dial.querySelector('#rate').textContent = hz + ' Hz';
  dial.querySelector('#period').textContent = interval + (english ? ' per step' : '一步');
  dial.querySelector('#scenario').textContent = label;
  dial.querySelector('#scale').textContent = (hz < 1 ? '10' : '1') + (english ? ' s' : ' 秒');
  const samples = Array.from({length: Math.ceil(hz)}, (_, i) => 'M' + (2 + i * 600 / hz) + ' 20V108');
  dial.querySelector('#ticks').setAttribute('d', samples.join(' '));
  marks.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
}
marks.forEach((button, i) => button.addEventListener('click', () => {
  slider.value = i;
  draw();
}));
slider.addEventListener('input', draw);
dial.querySelector('.controls').hidden = false;
draw();

const demo = document.querySelector('#approval');
const back = demo.querySelector('#back');
const next = demo.querySelector('#next');
const steps = english ? [
  ['Pending', '#123 · LA plant', '#124 · LA warehouse', 'Open request →', 'Row one points to #123. Watch it after the refresh.'],
  ['Request #123', 'LA plant', 'Approve request', 'Open dialog →', 'Keep the request ID. The old row coordinates have expired.'],
  ['Approve #123?', 'Confirm', 'Cancel', 'Confirm →', 'The dialog has focus. The page underneath is still visible.'],
  ['Pending · Refreshed', '#124 · LA warehouse', '#125 · LA plant', 'Replay ↺', 'Request #123 was approved. Repeating the first click now opens #124.']
] : [
  ['待处理', '#123　LA 工厂', '#124　LA 仓库', '打开详情 →', '当前可点的是第 1 行的 #123。列表刷新后，这个位置会换人。'],
  ['详情 · #123', 'LA 工厂', '通过申请', '调出确认框 →', '单号保留。离开列表后，旧行坐标作废。'],
  ['确认通过 #123？', '确认', '取消', '模拟确认 →', '弹窗接管焦点。底下的详情页仍在，按钮暂时不可用。'],
  ['待处理 · 已刷新', '#124　LA 仓库', '#125　LA 工厂', '重新演示 ↺', '#123 已通过，结果留作记录。第 1 行现在是 #124，不能重放刚才的点击。']
];
let current = 0;
function showStep(i) {
  current = i;
  const step = steps[i];
  [...demo.querySelector('#mock').children].forEach((row, j) => {
    row.textContent = step[j];
    row.className = j === (i === 1 ? 2 : 1) ? 'selected' : i === 2 ? 'confirm' : '';
  });
  demo.querySelector('#step').textContent = '0' + (i + 1) + ' / 04';
  demo.querySelector('#state').textContent = step[4];
  next.textContent = step[3];
  back.disabled = !i;
}
back.addEventListener('click', () => showStep(current - 1));
next.addEventListener('click', () => showStep((current + 1) % steps.length));
demo.querySelector('.actions').hidden = false;
showStep(0);
