export const serviceData: { [key: string]: { price: number; duration: number } } = {
    'Corte clasico': { price: 12, duration: 35 },
    'Corte degradado': { price: 14, duration: 45 },
    'Arreglo de barba': { price: 6, duration: 20 },
    'Corte degradado y barba': { price: 20, duration: 60 },
    'Corte niño & jubilado': { price: 10, duration: 35 },
    'Afeitado tradicional': { price: 8, duration: 30 },
    'Limpieza facial': { price: 6, duration: 20 },
};

export const serviceNames: string[] = Object.keys(serviceData);

export function getServicePrice(serviceType: string): number {
    return serviceData[serviceType]?.price || 0;
}

export function getServiceDuration(serviceType: string): number {
    return serviceData[serviceType]?.duration || 30;
}
