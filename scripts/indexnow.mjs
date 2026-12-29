const dryRun = !process.argv.includes('--submit');
const indexable = process.env.INDEXABLE !== 'false';
console.log(JSON.stringify({
  mode: dryRun ? 'DRY_RUN_SAFE' : 'BLOCKED_NO_AUTH',
  indexable,
  keyPresent: Boolean(process.env.INDEXNOW_KEY),
  note: dryRun
    ? '默认 --dry-run 安全模式，未发送任何搜索引擎提交请求。'
    : '当前授权边界禁止主动提交搜索引擎索引。',
}, null, 2));
