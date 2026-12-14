const photographs = [
  ['1470770841072-f978cf4d019e', 'Boathouse on a still mountain lake'],
  ['1470071459604-3b5ec3a7fe05', 'Mist curling over a green ridge at sunset'],
  ['1464822759023-fed622ff2c3b', 'Snowy peaks beyond a pine valley'],
  ['1472214103451-9374bd1c798e', 'Stone circle in a sunlit meadow']
];
const proof = document.querySelector('#proof');
const strip = document.querySelector('.strip');
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const noise = context.createImageData(canvas.width, canvas.height);
for (let i = 0; i < noise.data.length; i += 4) {
  noise.data.fill(Math.random() * 255, i, i + 3);
  noise.data[i + 3] = 255;
}
context.putImageData(noise, 0, 0);

photographs.forEach(([id, description], index) => {
  const button = document.createElement('button');
  const thumbnail = new Image();
  thumbnail.src = 'photographs/' + id + '.jpg';
  thumbnail.alt = description;
  const number = '0' + (index + 1);
  button.append(thumbnail, number);
  strip.append(button);
  button.onclick = () => {
    for (const item of strip.children) item.setAttribute('aria-pressed', item === button);
    proof.src = thumbnail.src;
    proof.alt = description;
    document.querySelector('#frame').textContent = 'Frame ' + number + ' / 04';
    document.querySelector('footer a').href = 'https://images.unsplash.com/photo-' + id;
  };
});
strip.firstElementChild.click();

const looks = {
  gold: 'sepia(.27) saturate(1.29) contrast(1.06)',
  pine: 'hue-rotate(17deg) saturate(.72) contrast(1.18)',
  mono: 'grayscale(1) contrast(1.32)'
};
const exposure = document.querySelector('#exposure');
const grain = document.querySelector('#grain');
function develop() {
  const stock = document.querySelector('input:checked').value;
  proof.style.filter = looks[stock] + ' brightness(' + 2 ** exposure.value + ')';
  canvas.style.opacity = grain.value / 150;
  document.querySelector('output[for=exposure]').value = Number(exposure.value).toFixed(1) + ' EV';
  document.querySelector('output[for=grain]').value = grain.value + '%';
}
document.querySelector('aside').oninput = develop;
document.querySelector('footer button').onclick = () => {
  document.querySelector('[value=gold]').checked = true;
  exposure.value = exposure.defaultValue;
  grain.value = grain.defaultValue;
  develop();
};
develop();
