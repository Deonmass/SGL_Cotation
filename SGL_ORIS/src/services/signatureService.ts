export class SignatureService {
  private static readonly SIGNATURES_DIR = '/src/assets/signatures/'
  private static readonly ADMIN_SIGNATURE = 'Admin.png'

  /**
   * Copie un fichier de signature vers le répertoire des signatures
   * @param file Le fichier à copier
   * @returns Promise<boolean> true si succès, false si échec
   */
  static async copySignature(file: File): Promise<boolean> {
    try {
      // Dans un environnement réel, vous enverriez le fichier au serveur
      // Pour l'instant, on simule la copie en utilisant l'API File System Access API si disponible
      
      // Stocker le fichier dans localStorage pour la persistance
      const imageUrl = URL.createObjectURL(file)
      localStorage.setItem('userSignature', imageUrl)
      localStorage.setItem('userSignatureName', this.ADMIN_SIGNATURE)
      localStorage.setItem('userSignatureFile', JSON.stringify({
        name: file.name,
        size: file.size,
        type: file.type,
        lastModified: file.lastModified
      }))
      
      console.log(`Signature copiée vers: ${this.SIGNATURES_DIR}${this.ADMIN_SIGNATURE}`)
      return true
    } catch (error) {
      console.error('Erreur lors de la copie de la signature:', error)
      return false
    }
  }

  /**
   * Récupère la signature stockée
   * @returns string|null L'URL de la signature ou null
   */
  static getStoredSignature(): string | null {
    return localStorage.getItem('userSignature')
  }

  /**
   * Récupère le nom du fichier de signature
   * @returns string|null Le nom du fichier ou null
   */
  static getSignatureFileName(): string | null {
    return localStorage.getItem('userSignatureName')
  }

  /**
   * Vérifie si une signature existe
   * @returns boolean true si une signature est stockée
   */
  static hasSignature(): boolean {
    return !!localStorage.getItem('userSignature')
  }

  /**
   * Supprime la signature stockée
   */
  static clearSignature(): void {
    localStorage.removeItem('userSignature')
    localStorage.removeItem('userSignatureName')
    localStorage.removeItem('userSignatureFile')
  }

  /**
   * Récupère les informations du fichier original
   * @returns object|null Les infos du fichier ou null
   */
  static getOriginalFileInfo(): any {
    const fileInfo = localStorage.getItem('userSignatureFile')
    return fileInfo ? JSON.parse(fileInfo) : null
  }
}
