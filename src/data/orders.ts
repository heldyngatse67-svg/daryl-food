/**
 * POINT D'INTÉGRATION UNIQUE des commandes et du paiement.
 *
 * ⚠ DÉMONSTRATION : rien n'est transmis au restaurant et aucun montant n'est débité.
 * Pour la mise en production, remplacez `submitOrder` par un appel à VOTRE serveur, qui
 * recalcule les prix, enregistre la commande puis crée la session de paiement chez votre
 * prestataire (mobile money, carte…). Ne mettez jamais de clé secrète dans le navigateur
 * et ne marquez une commande « payée » qu'après confirmation du prestataire côté serveur.
 */
export type Service = 'dine-in' | 'takeaway' | 'delivery';
export interface Order {
  service: Service; name: string; phone: string; address?: string; table?: string; note?: string;
  lines: { label: string; qty: number; unit: number }[]; total: number;
}
export const PAYMENT_CONNECTED = false;

export async function submitOrder(order: Order): Promise<{ reference: string; paid: false }> {
  const reference = 'DF-' + Date.now().toString(36).slice(-5).toUpperCase();
  try {
    const all = JSON.parse(localStorage.getItem('daryl.orders') ?? '[]');
    localStorage.setItem('daryl.orders', JSON.stringify([...all, { reference, createdAt: new Date().toISOString(), paid: false, ...order }].slice(-20)));
  } catch { /* stockage indisponible : la démo continue */ }
  return { reference, paid: false };
}
