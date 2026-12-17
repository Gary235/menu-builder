export type StarterCategory = { name: string; kind: "food" | "drink" | "other"; items: [string, string, number][] };
export type Starter = { id: string; name: string; description: string; categories: StarterCategory[] };

export const STARTERS: Starter[] = [
  {
    id: "parrilla",
    name: "Parrilla argentina",
    description: "Entradas, parrilla, guarniciones, postres y bebidas.",
    categories: [
      { name: "Entradas", kind: "food", items: [
        ["Provoleta a la parrilla", "Provolone fundido con oregano y aceite de oliva", 9800],
        ["Empanadas de carne (unidad)", "Cortadas a cuchillo, horno de barro", 2600],
        ["Molleja crocante", "Con limon y sal gruesa", 13500],
        ["Chorizo criollo", "Pan de campo y chimichurri", 6900],
      ]},
      { name: "Parrilla", kind: "food", items: [
        ["Bife de chorizo 400 g", "Corte clasico, a punto", 24500],
        ["Ojo de bife 400 g", "Jugoso y tierno", 26800],
        ["Asado de tira", "Costillar cortado fino, 500 g", 22900],
        ["Vacio", "Cocinado lento, 450 g", 23500],
        ["Parrillada para dos", "Chorizo, morcilla, asado, vacio, molleja", 52000],
      ]},
      { name: "Guarniciones", kind: "food", items: [
        ["Papas fritas", "Corte bastón", 6500],
        ["Ensalada mixta", "Lechuga, tomate, cebolla", 5800],
        ["Pure de papas", "Con manteca y nuez moscada", 5900],
      ]},
      { name: "Postres", kind: "food", items: [
        ["Flan casero", "Con dulce de leche y crema", 6800],
        ["Panqueque con dulce de leche", "Flambeado", 7200],
        ["Vigilante", "Queso y dulce de batata", 6200],
      ]},
      { name: "Bebidas", kind: "drink", items: [
        ["Gaseosa 500 ml", "Linea Coca-Cola", 3200],
        ["Agua mineral 500 ml", "Con o sin gas", 2600],
        ["Cerveza artesanal pinta", "Rubia, roja o negra", 5200],
        ["Vino Malbec copa", "Mendoza", 5500],
        ["Vino Malbec botella", "Mendoza", 19800],
      ]},
    ],
  },
  {
    id: "cafe",
    name: "Cafe y pasteleria",
    description: "Cafeteria, tostados, pasteleria y jugos.",
    categories: [
      { name: "Cafeteria", kind: "drink", items: [
        ["Cafe espresso", "", 2800],
        ["Cortado", "", 3000],
        ["Cafe con leche", "", 3500],
        ["Capuchino italiano", "", 4200],
        ["Submarino", "Leche caliente con barra de chocolate", 4800],
      ]},
      { name: "Tostados y salado", kind: "food", items: [
        ["Tostado de jamon y queso", "Pan de miga o lactal", 6900],
        ["Avocado toast", "Pan de masa madre, huevo poche", 9500],
        ["Medialunas (x3)", "De manteca", 4500],
      ]},
      { name: "Pasteleria", kind: "food", items: [
        ["Cheesecake de frutos rojos", "", 6800],
        ["Lemon pie", "", 6200],
        ["Alfajor de maicena", "", 2400],
      ]},
      { name: "Jugos y licuados", kind: "drink", items: [
        ["Jugo de naranja exprimido", "", 4500],
        ["Licuado de banana", "Con leche o agua", 4800],
      ]},
    ],
  },
  {
    id: "pizzeria",
    name: "Pizzeria",
    description: "Pizzas, fugazzeta, empanadas y cerveza.",
    categories: [
      { name: "Pizzas", kind: "food", items: [
        ["Muzzarella", "Salsa de tomate, muzzarella, aceitunas", 11500],
        ["Napolitana", "Muzzarella, tomate fresco, ajo", 13200],
        ["Fugazzeta rellena", "Cebolla y doble muzzarella", 14800],
        ["Calabresa", "Longaniza calabresa y morrones", 14200],
      ]},
      { name: "Empanadas", kind: "food", items: [
        ["Empanada de carne", "", 2500],
        ["Empanada de jamon y queso", "", 2400],
        ["Empanada de humita", "", 2400],
      ]},
      { name: "Bebidas", kind: "drink", items: [
        ["Cerveza lata 473 ml", "", 3900],
        ["Gaseosa 1,5 L", "", 5200],
        ["Fernet con coca", "", 6500],
      ]},
    ],
  },
];
export const starterById = (id: string) => STARTERS.find((s) => s.id === id);
