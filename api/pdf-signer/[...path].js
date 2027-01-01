import { handlePdfSignerRequest } from '../../lib/pdf-signer/handler.mjs';
import { createRuntime } from '../../lib/pdf-signer/runtime.mjs';

export default {
  fetch(request) {
    return handlePdfSignerRequest(request, createRuntime());
  },
};
