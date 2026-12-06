import { PRODUCT_SAFETY_BOUNDARIES } from '@caredose/shared';
import { createGatewayApp } from './app';

const { app } = createGatewayApp();
const port = Number(process.env.LLM_GATEWAY_PORT ?? 3002);

app.listen(port, () => {
  console.log(`[CareDose LLM Gateway] Running on http://localhost:${port}`);
  console.log(
    '[CareDose LLM Gateway] Safety boundary enforced:',
    PRODUCT_SAFETY_BOUNDARIES.nonClinicalScope,
  );
});

export { app };
