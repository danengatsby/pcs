const film = document.querySelector('video')
const chapters = Array.from(document.querySelectorAll('button[data-start]'))
for (const button of chapters) {
  button.addEventListener('click', () => {
    film.currentTime = Number(button.dataset.start)
    film.focus({ preventScroll: true })
    film.scrollIntoView({ block: 'center' })
    film.play().catch(() => {
      document.querySelector('[role=status]').textContent = 'Apasă butonul de redare din player. Poți și descărca filmul sau citi transcrierea.'
    })
  })
}
film.addEventListener('playing', () => { document.querySelector('[role=status]').textContent = '' })
film.addEventListener('timeupdate', () => {
  const active = chapters.filter(button => Number(button.dataset.start) <= film.currentTime).at(-1)
  for (const button of chapters) {
    if (button === active) button.setAttribute('aria-current', 'time')
    else button.removeAttribute('aria-current')
  }
})
