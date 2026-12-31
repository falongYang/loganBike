import './styles.css';
import { createStore } from './store';
import { createBikeScene } from './bikeScene';
import { mountApp } from './ui';

const root = document.getElementById('app');
if (!root) {
  throw new Error('LOGAN CYCLING CLUB: #app root not found');
}

const store = createStore();
const bike = createBikeScene();
mountApp(root, store, bike);
