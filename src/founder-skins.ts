import * as T from 'three';
import type { FighterId } from './rules';

export const founderSkins = {
  breakwater: {
    fighter: 'bronko', name: 'Guardamareas', description: 'Hombreras remachadas, brazales de dique y un estandarte de la primera tripulación.',
  },
  lantern: {
    fighter: 'rusty', name: 'Farol Abisal', description: 'Equipo de buzo de cobre, depósitos a la espalda y un farol de rescate sobre el casco.',
  },
} as const satisfies Record<string, { fighter: FighterId; name: string; description: string }>;
export type FounderSkinId = keyof typeof founderSkins;
export const founderSkinFor = (fighter: FighterId) =>
  (Object.keys(founderSkins) as FounderSkinId[]).find(id => founderSkins[id].fighter === fighter);

type Point = [number, number, number];

export function mountFounderSkin(root: T.Group, id: FounderSkinId) {
  const brass = new T.MeshStandardMaterial({ color: id === 'breakwater' ? 0xdaa354 : 0xe9933d, metalness: .36, roughness: .48 });
  const enamel = new T.MeshStandardMaterial({ color: id === 'breakwater' ? 0x235356 : 0x164653, roughness: .43, metalness: .16 });
  const dark = new T.MeshStandardMaterial({ color: 0x302829, roughness: .72 });
  const lamp = new T.MeshStandardMaterial({ color: 0xeefbaa, emissive: 0x9ff4b3, emissiveIntensity: .65 });
  const costume = new T.Group();
  costume.name = id;
  root.add(costume);

  const batches: { group: T.Group; joint: string }[] = [];
  function piece(joint: string, position: Point) {
    const group = new T.Group();
    group.position.set(...position);
    costume.add(group);
    batches.push({ group, joint });
    return group;
  }
  function mesh(group: T.Group, geometry: T.BufferGeometry, material: T.Material, [x, y, z]: Point = [0, 0, 0]) {
    const item = new T.Mesh(geometry, material);
    item.position.set(x, y, z);
    group.add(item);
    return item;
  }
  function panel(group: T.Group, points: [number, number][], depth: number, material: T.Material, position?: Point) {
    const outline = new T.Shape();
    outline.moveTo(...points[0]);
    points.slice(1).forEach(point => outline.lineTo(...point));
    outline.closePath();
    return mesh(group, new T.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelSize: .018, bevelThickness: .012, bevelSegments: 1 }), material, position);
  }
  function rivet(group: T.Group, position: Point) {
    mesh(group, new T.SphereGeometry(.037, 8, 5), brass, position).scale.z = .5;
  }

  if (id === 'breakwater') {
    for (const [side, sign] of [['Left', 1], ['Right', -1]] as const) {
      const shoulder = piece(side + 'Arm', [sign * .36, 1.53, .05]);
      shoulder.rotation.z = -sign * .24;
      const shell: [number, number][] = [[-.23, -.14], [-.21, .075], [-.105, .20], [.13, .20], [.24, .08], [.25, -.16], [.08, -.23]];
      panel(shoulder, shell, .24, brass, [0, 0, -.12]);
      panel(shoulder, shell.map(([x, y]) => [x * .79, y * .77]), .027, enamel, [0, .016, .145]);
      rivet(shoulder, [sign * .13, .093, .18]);
      rivet(shoulder, [sign * .14, -.093, .18]);

      const cuff = piece(side + 'ForeArm', [sign * .664, 1.07, .23]);
      cuff.rotation.z = sign * .18;
      panel(cuff, [[-.13, -.09], [-.1, .10], [.11, .13], [.15, -.07], [.08, -.13]], .09, enamel);
      mesh(cuff, new T.BoxGeometry(.23, .046, .025), brass, [0, -.043, .115]);
      rivet(cuff, [0, .043, .12]);
    }

    const belt = piece('Hips', [0, .98, .36]);
    panel(belt, [[-.14, .02], [.14, .02], [.12, -.26], [0, -.21], [-.12, -.26]], .023, enamel);
    mesh(belt, new T.BoxGeometry(.34, .075, .035), brass, [0, .015, .034]);
    const badge = mesh(belt, new T.CylinderGeometry(.062, .067, .035, 6), brass, [0, -.095, .046]);
    badge.rotation.x = Math.PI / 2;
  } else {
    const helmet = piece('Head', [0, 1.85, 0]);
    for (const x of [-.314, .314]) {
      const hinge = mesh(helmet, new T.CylinderGeometry(.115, .139, .095, 10), brass, [x, -.014, .009]);
      hinge.rotation.z = Math.PI / 2;
      const glass = mesh(helmet, new T.CylinderGeometry(.073, .073, .054, 10), dark, [x * 1.14, -.014, .009]);
      glass.rotation.z = Math.PI / 2;
    }
    const crown = mesh(helmet, new T.SphereGeometry(.29, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), enamel, [0, .21, -.045]);
    crown.scale.set(1.05, .52, .87);
    const rim = mesh(helmet, new T.TorusGeometry(.267, .034, 8, 18), brass, [0, .20, -.045]);
    rim.rotation.x = Math.PI / 2;
    rim.scale.y = .87;
    const lens = mesh(helmet, new T.CylinderGeometry(.11, .09, .106, 10), brass, [0, .23, .244]);
    lens.rotation.x = Math.PI / 2;
    mesh(helmet, new T.CircleGeometry(.076, 12), lamp, [0, .23, .30]);
    const lensRim = mesh(helmet, new T.TorusGeometry(.077, .012, 6, 12), dark, [0, .23, .303]);
    lensRim.scale.y = .95;

    const bib = piece('Spine2', [0, 1.315, .245]);
    const shield: [number, number][] = [[-.27, .12], [-.23, .22], [.23, .22], [.27, .12],
      [.19, -.19], [0, -.26], [-.19, -.19]];
    panel(bib, shield, .062, brass);
    panel(bib, shield.map(([x, y]) => [x * .80, y * .79]), .021, enamel, [0, 0, .08]);
    const gauge = mesh(bib, new T.CylinderGeometry(.082, .082, .03, 12), brass, [0, .035, .12]);
    gauge.rotation.x = Math.PI / 2;
    mesh(bib, new T.CircleGeometry(.058, 12), dark, [0, .035, .137]);
    mesh(bib, new T.BoxGeometry(.012, .059, .008), lamp, [0, .045, .141]).rotation.z = -.59;
    rivet(bib, [-.16, -.110, .105]);
    rivet(bib, [.16, -.110, .105]);

    const pack = piece('Spine2', [0, 1.33, -.29]);
    mesh(pack, new T.BoxGeometry(.54, .38, .11), dark);
    for (const x of [-.16, .16]) {
      mesh(pack, new T.CapsuleGeometry(.118, .41, 5, 12), enamel, [x, 0, -.10]);
      for (const y of [-.175, .171]) mesh(pack, new T.CylinderGeometry(.124, .124, .058, 12), brass, [x, y, -.10]);
      mesh(pack, new T.CylinderGeometry(.055, .065, .088, 10), brass, [x, .336, -.10]);
    }
    mesh(pack, new T.CylinderGeometry(.042, .042, .32, 8), brass, [0, .368, -.10]).rotation.z = Math.PI / 2;
  }

  // Coloca cada pieza en el espacio normalizado del modelo y luego la vincula
  // a su hueso conservando la pose. Solo se modifican los accesorios del clon.
  root.updateMatrixWorld(true);
  for (const { group, joint } of batches) {
    root.getObjectByName('mixamorig' + joint)?.attach(group);
  }
  return () => {
    for (const { group } of batches) {
      group.removeFromParent();
      group.traverse(object => { if (object instanceof T.Mesh) object.geometry.dispose(); });
    }
    costume.removeFromParent();
    [brass, enamel, dark, lamp].forEach(material => material.dispose());
  };
}
