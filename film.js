// Watch plays the film on YouTube: the wide cut on a wide screen, the upright cut on a tall one.
const $=id=>document.getElementById(id);
const film=$('film'),frame=film.querySelector('iframe');
const cuts={wide:'RFj3RGQQqh8',tall:'76RvvgL4wQY'};

$('watch').onclick=()=>{
  const tall=innerHeight>innerWidth;
  film.classList.toggle('tall',tall);
  frame.src=`https://www.youtube-nocookie.com/embed/${tall?cuts.tall:cuts.wide}?autoplay=1&rel=0&playsinline=1`;
  film.showModal();
};
film.querySelector('.close').onclick=()=>film.close();
film.onclick=e=>{
  if(e.target!==film) return;
  const box=film.getBoundingClientRect();
  if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) film.close();
};
// Closing stops the film
film.onclose=()=>{frame.src='about:blank'};
