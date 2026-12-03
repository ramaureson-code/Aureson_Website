import { adminClient, endpoint, HttpError, isUuid, json, mustBeAdmin, readJson } from './_lib';
import { esc, layout, salesEmail, sendMail } from './_mail';

const LABEL: Record<string, string> = { processing: 'is being prepared', shipped: 'has been shipped', delivered: 'has been delivered', cancelled: 'was cancelled', refunded: 'was refunded' };

/** Admin-only: email the customer about their order's current status. Other statuses send nothing. */
export const handler = endpoint({ name: 'notify-order-status', methods: ['POST'], failMessage: 'Could not send the email.' }, async (event) => {
  const db = adminClient();
  await mustBeAdmin(db, event.headers);
  const { orderId } = readJson(event);
  if (!isUuid(orderId)) throw new HttpError(400, 'orderId required');
  const { data: o, error } = await db.from('orders').select('order_number,status,contact_email,courier,tracking_number,shipping_address').eq('id', orderId).maybeSingle();
  if (error) throw error;
  if (!o) throw new HttpError(404, 'Order not found.');
  if (!o.contact_email || !LABEL[o.status]) return json(200, { sent: false });
  const track = o.tracking_number ? `<p>Courier: <strong>${esc(o.courier || '-')}</strong><br>Tracking number: <strong>${esc(o.tracking_number)}</strong></p>` : '';
  const sent = await sendMail({
    to: o.contact_email, subject: `Order ${o.order_number} ${LABEL[o.status]}`, replyTo: salesEmail(),
    html: layout(`Your order ${LABEL[o.status]}`, `<p>Hi ${esc((o.shipping_address as any)?.name || '')}, your order <strong>${esc(o.order_number)}</strong> ${LABEL[o.status]}.</p>${track}<p>Questions? Reply to this email or WhatsApp us.</p>`),
  });
  return json(200, { sent });
});
