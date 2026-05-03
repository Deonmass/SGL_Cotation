import { useAuth } from '../contexts/AuthContext';

export function usePermission() {
  const { agent } = useAuth();
  const normalizePermissionKey = (value: string): string =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/_+/g, '_');

  const keyMatches = (candidate: string, target: string): boolean => {
    const candidateKey = normalizePermissionKey(candidate);
    const targetKey = normalizePermissionKey(target);
    if (!candidateKey || !targetKey) return false;
    return (
      candidateKey === targetKey ||
      candidateKey.startsWith(`${targetKey}_`)
    );
  };
  const singularizeKey = (value: string): string =>
    value.endsWith('s') ? value.slice(0, -1) : value;
  const menuKeyMatches = (candidate: string, target: string): boolean => {
    const candidateKey = normalizePermissionKey(candidate);
    const targetKey = normalizePermissionKey(target);
    if (!candidateKey || !targetKey) return false;
    if (candidateKey === targetKey) return true;
    // Tolère les variations singulier/pluriel (ao-cotation / ao-cotations),
    // mais évite les faux positifs par préfixe sur des sous-menus.
    return singularizeKey(candidateKey) === singularizeKey(targetKey);
  };

  const isAllowedValue = (value: unknown): boolean => {
    if (value === true || value === 1) return true;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'oui';
    }
    return false;
  };

  // Fonction pour rechercher récursivement dans l'objet permissions
  const searchPermissionRecursive = (obj: any, targetKey: string, targetAction: string): boolean => {
    if (!obj || typeof obj !== 'object') {
      return false;
    }

    // Chercher la clé en ignorant la casse
    for (const key in obj) {
      if (menuKeyMatches(key, targetKey)) {
        const value = obj[key];
        if (typeof value === 'object' && value !== null) {
          // Chercher l'action dans ce sous-objet
          for (const actionKey in value) {
            if (keyMatches(actionKey, targetAction)) {
              return isAllowedValue(value[actionKey]);
            }
          }
        }
      }

      // Récursion pour les sous-objets
      if (typeof obj[key] === 'object' && obj[key] !== null) {
        const result = searchPermissionRecursive(obj[key], targetKey, targetAction);
        if (result) {
          return true;
        }
      }
    }

    return false;
  };

  // Parse des permissions
  const getPermissions = () => {
    const rawPermissions = (agent as any)?.permission_cotation ?? agent?.permission;
    if (!rawPermissions) {
      console.warn('No permission data found for agent:', agent);
      return null;
    }
    try {
      let perms = rawPermissions;
      if (typeof perms === 'string') {
        perms = JSON.parse(perms);
      }
      return perms;
    } catch (err) {
      console.error('Error parsing permissions:', err, 'Raw permission:', rawPermissions);
      return null;
    }
  };

  // Vérifier une permission spécifique
  const hasPermission = (menu: string, action: string): boolean => {
    const perms = getPermissions();
    if (!perms) return false;
    return searchPermissionRecursive(perms, menu, action);
  };

  // Vérifier si l'utilisateur peut voir un menu
  const canView = (menu: string): boolean => {
    return hasPermission(menu, 'voir');
  };

  // Vérifier si l'utilisateur peut créer
  const canCreate = (menu: string): boolean => {
    return hasPermission(menu, 'creer');
  };

  // Vérifier si l'utilisateur peut modifier
  const canEdit = (menu: string): boolean => {
    return hasPermission(menu, 'modifier');
  };

  // Vérifier si l'utilisateur peut supprimer
  const canDelete = (menu: string): boolean => {
    return hasPermission(menu, 'supprimer');
  };

  // Vérifier si l'utilisateur peut valider
  const canValidate = (menu: string): boolean => {
    return hasPermission(menu, 'valider');
  };

  // Vérifier si c'est un validateur DR
  const isValidatorDR = (region?: string): boolean => {
    return hasPermission('factures_pending_dr', 'valider');
  };

  // Vérifier si c'est un validateur DOP
  const isValidatorDOP = (): boolean => {
    return hasPermission('factures_pending_dop', 'valider') || hasPermission('factures_ffg_pending_dop', 'valider');
  };

  // Vérifier si l'utilisateur peut rejeter au niveau DR
  const canRejectDR = (): boolean => {
    return hasPermission('factures_pending_dr', 'rejeter');
  };

  // Vérifier si l'utilisateur peut rejeter au niveau DOP
  const canRejectDOP = (): boolean => {
    return hasPermission('factures_pending_dop', 'rejeter') || hasPermission('factures_ffg_pending_dop', 'rejeter');
  };

  // Vérifier si l'utilisateur peut voir les validations DR
  const canViewDR = (): boolean => {
    return hasPermission('factures_pending_dr', 'voir');
  };

  // Vérifier si l'utilisateur peut voir les validations DOP
  const canViewDOP = (): boolean => {
    return hasPermission('factures_pending_dop', 'voir') || hasPermission('factures_ffg_pending_dop', 'voir');
  };

  // Vérifier si un onglet de factures est visible selon la région
  const canViewInvoiceTab = (tabId: string): boolean => {
    // D'abord vérifier si l'utilisateur a la permission de voir les factures
    if (!hasPermission('factures', 'voir')) {
      return false;
    }

    // Pour les onglets de validation, vérifier soit la permission "voir" spécifique soit les permissions de validateur
    if (tabId === 'factures-pending') {
      return hasPermission('factures_pending_dr', 'voir') || isValidatorDR(agent?.REGION || '');
    }
    if (tabId === 'factures-ffg-pending') {
      return hasPermission('factures_ffg_pending_dr', 'voir') || isValidatorDR(agent?.REGION || '');
    }
    // Si c'est un onglet DOP, vérifier soit la permission "voir" soit dop_tout
    if (tabId === 'factures-pending-dop') {
      return hasPermission('factures_pending_dop', 'voir') || isValidatorDOP();
    }
    if (tabId === 'factures-ffg-pending-dop') {
      return hasPermission('factures_ffg_pending_dop', 'voir') || isValidatorDOP();
    }
    // Les autres onglets sont visibles si l'utilisateur a accès aux factures
    return hasPermission('factures', 'voir');
  };

  // Obtenir toutes les permissions
  const getAllPermissions = () => {
    return getPermissions();
  };

  // Vérifier si l'utilisateur peut marquer une facture comme payée
  const canMarkAsPaid = (scope: 'operationnel' | 'frais-generaux' = 'operationnel'): boolean => {
    const paymentOrderMenu = scope === 'frais-generaux' ? 'factures_ffg_payment_order' : 'factures_payment_order';
    const invoiceMenu = scope === 'frais-generaux' ? 'factures_ffg' : 'factures';
    return hasPermission(paymentOrderMenu, 'marquer_payee') || hasPermission(invoiceMenu, 'marquer_payee');
  };

  const canEstablishPaymentOrder = (scope: 'operationnel' | 'frais-generaux' = 'operationnel'): boolean => {
    const validatedMenu = scope === 'frais-generaux' ? 'factures_ffg_validated' : 'factures_validated';
    const paymentOrderMenu = scope === 'frais-generaux' ? 'factures_ffg_payment_order' : 'factures_payment_order';
    const invoiceMenu = scope === 'frais-generaux' ? 'factures_ffg' : 'factures';
    return hasPermission(validatedMenu, 'establir_op') ||
      hasPermission(paymentOrderMenu, 'establir_op') ||
      hasPermission(invoiceMenu, 'establir_op');
  };

  // Vérifier si l'utilisateur peut gérer sa signature (validateur DR ou DOP)
  const canManageOwnSignature = (): boolean => {
    return isValidatorDR() || isValidatorDOP();
  };

  return {
    hasPermission,
    canView,
    canCreate,
    canEdit,
    canDelete,
    canValidate,
    isValidatorDR,
    isValidatorDOP,
    canRejectDR,
    canRejectDOP,
    canViewDR,
    canViewDOP,
    canMarkAsPaid,
    canEstablishPaymentOrder,
    canManageOwnSignature,
    canViewInvoiceTab,
    getAllPermissions
  };
}
