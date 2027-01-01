import { handleArcadeRequest } from '../lib/arcade/handler.mjs';
import { createArcadeRuntime } from '../lib/arcade/runtime.mjs';

export const config = {
  api: { bodyParser: false },
};

export default {
  fetch(request) {
    return handleArcadeRequest(request, createArcadeRuntime());
  },
};
