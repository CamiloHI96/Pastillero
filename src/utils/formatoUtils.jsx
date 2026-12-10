import React from 'react';
import { Pill, Syringe, Droplet, Layers, Sparkles } from 'lucide-react';

export const FORMATO_META = {
  pastilla: { label: 'Pastilla', unidad: 'pastillas', Icon: Pill, colorClass: 'text-emerald-500' },
  jarabe: { label: 'Jarabe', unidad: 'ml', Icon: Layers, colorClass: 'text-amber-500' },
  gotas: { label: 'Gotas', unidad: 'gotas/ml', Icon: Droplet, colorClass: 'text-sky-500' },
  inyeccion: { label: 'Inyección', unidad: 'ampollas', Icon: Syringe, colorClass: 'text-rose-500' },
  inhalador: { label: 'Inhalador', unidad: 'dosis', Icon: Sparkles, colorClass: 'text-indigo-500' },
  general: { label: 'General', unidad: 'unidades', Icon: Pill, colorClass: 'text-sky-500' }
};

export const FORMATOS_SELECCIONABLES = ['pastilla', 'jarabe', 'gotas', 'inyeccion', 'inhalador'];

/**
 * Devuelve el icono React del medicamento manteniendo su tamaño (shrink-0).
 */
export function obtenerIconoFormato(tipoFormato, sizeClass = 'w-4 h-4') {
  const { Icon, colorClass } = FORMATO_META[tipoFormato] || FORMATO_META.general;
  return <Icon className={`${sizeClass} ${colorClass} shrink-0`} />;
}

/**
 * Devuelve la etiqueta plural de inventario correspondiente.
 */
export function obtenerUnidadStock(tipoFormato) {
  return (FORMATO_META[tipoFormato] || FORMATO_META.general).unidad;
}
