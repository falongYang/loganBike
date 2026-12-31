<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app';

onLaunch(() => {
  // 应用启动：store 为懒加载单例，首次页面挂载时创建。
});
</script>

<style>
page {
  background-color: #0a0a0d;
  color: #e9e7e2;
  font-family: 'PingFang SC', 'Helvetica Neue', 'Segoe UI', sans-serif;
}

.uni-page-body {
  background-color: #0a0a0d;
  color: #e9e7e2;
}

view {
  box-sizing: border-box;
}
</style>
