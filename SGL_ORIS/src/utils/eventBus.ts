// EventBus pour la communication entre composants
type EventCallback = (...args: any[]) => void

class EventBus {
  private events: { [key: string]: EventCallback[] } = {}

  // S'abonner à un événement
  on(event: string, callback: EventCallback): void {
    if (!this.events[event]) {
      this.events[event] = []
    }
    this.events[event].push(callback)
  }

  // Se désabonner d'un événement
  off(event: string, callback: EventCallback): void {
    if (!this.events[event]) return
    
    const index = this.events[event].indexOf(callback)
    if (index > -1) {
      this.events[event].splice(index, 1)
    }
  }

  // Émettre un événement
  emit(event: string, ...args: any[]): void {
    if (!this.events[event]) return
    
    this.events[event].forEach(callback => {
      try {
        callback(...args)
      } catch (error) {
        console.error(`Erreur dans le callback pour l'événement ${event}:`, error)
      }
    })
  }

  // Nettoyer tous les événements
  clear(): void {
    this.events = {}
  }
}

export const eventBus = new EventBus()
export default eventBus
