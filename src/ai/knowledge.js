const SIGNS={
  Aries:{element:'Fire',modality:'Cardinal',ruler:'Mars',themes:'initiative, courage, direct action'},Taurus:{element:'Earth',modality:'Fixed',ruler:'Venus',themes:'stability, resources, embodiment'},
  Gemini:{element:'Air',modality:'Mutable',ruler:'Mercury',themes:'curiosity, communication, exchange'},Cancer:{element:'Water',modality:'Cardinal',ruler:'Moon',themes:'home, care, emotional safety'},
  Leo:{element:'Fire',modality:'Fixed',ruler:'Sun',themes:'identity, creativity, leadership'},Virgo:{element:'Earth',modality:'Mutable',ruler:'Mercury',themes:'discernment, craft, service'},
  Libra:{element:'Air',modality:'Cardinal',ruler:'Venus',themes:'relationship, fairness, collaboration'},Scorpio:{element:'Water',modality:'Fixed',ruler:'Pluto',themes:'depth, trust, transformation'},
  Sagittarius:{element:'Fire',modality:'Mutable',ruler:'Jupiter',themes:'learning, meaning, exploration'},Capricorn:{element:'Earth',modality:'Cardinal',ruler:'Saturn',themes:'structure, responsibility, mastery'},
  Aquarius:{element:'Air',modality:'Fixed',ruler:'Uranus',themes:'independence, community, innovation'},Pisces:{element:'Water',modality:'Mutable',ruler:'Neptune',themes:'imagination, empathy, spiritual sensitivity'}
};
const HOUSES={
  1:'identity and first presentation',2:'resources and values',3:'communication and immediate environment',4:'home and private foundations',5:'creativity and play',
  6:'work routines and wellbeing',7:'partnership and open agreements',8:'shared resources and depth',9:'higher learning and broader horizons',10:'career and public responsibility',
  11:'community and future goals',12:'rest, retreat and the unconscious'
};
const ASPECTS={
  Conjunction:'focused or fused expression',Sextile:'accessible opportunity through practical effort',Square:'friction requiring an active adjustment',
  Trine:'natural ease or reinforcement',Opposition:'polarization that seeks integration'
};
module.exports={SIGNS,HOUSES,ASPECTS};
