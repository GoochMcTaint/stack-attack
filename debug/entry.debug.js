// Debug build entry. The normal build uses src/client/entry.js and never sees this folder.
import { createApp } from '../src/client/main.js';
import { attachDebug } from './overlay.js';
attachDebug(createApp());
