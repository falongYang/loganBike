<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app';
import { appStore } from './lib/runtime';
import { SHARE_HASH_PREFIX, decodeBuildState } from './lib/share';

// F-DATA-002：URL hash 进页自动还原（#b=<token>）
onLaunch(() => {
  // 应用启动：store 为懒加载单例，首次页面挂载时创建。
  window.setTimeout(() => {
    const hash = window.location.hash || '';
    if (!hash.startsWith(SHARE_HASH_PREFIX)) return;
    const restored = decodeBuildState(hash.slice(SHARE_HASH_PREFIX.length));
    if (!restored) {
      uni.showToast({ title: '分享链接格式无效，已忽略', icon: 'none' });
      return;
    }
    appStore.setFrame(restored.frameId);
    appStore.setWheel('front', restored.frontWheelId);
    appStore.setWheel('rear', restored.rearWheelId);
    appStore.setGroupSet(restored.groupsetId);
    appStore.setPaint({ ...restored.paint });
    uni.showToast({ title: '已载入朋友分享的装车方案', icon: 'none' });
  }, 300);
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

/* 交付总 D1 热修（动态验收 round1/2 U2）：uni-app H5 的 uni-scroll-view 默认 content-box，
   .panel 的 width:100% + padding 会把面板撑到 390+24rpx=415px，移动端右侧被裁切。
   全局统一 border-box，页面内 .panel 无需逐个改。 */
uni-scroll-view {
  box-sizing: border-box;
}
</style>
