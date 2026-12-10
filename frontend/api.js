import axios from 'axios';

export async function review(action, payload) {
  const request = { action, payload };
  if (document.documentElement.dataset.runtime === 'local') {
    return (await axios.post('/review', request)).data;
  }
  const { data } = await axios.post('/gradio_api/call/review', { data: [request] });
  if (!data.event_id) throw new Error('The server did not accept the request.');
  return new Promise((resolve, reject) => {
    const stream = new EventSource('/gradio_api/call/review/' + encodeURIComponent(data.event_id));
    function finish(result, error) {
      clearTimeout(timer);
      stream.close();
      if (error) reject(new Error(error));
      else resolve(result);
    }
    const timer = setTimeout(() => finish(null, 'Assessment timed out.'), 180000);
    stream.addEventListener('complete', event => {
      try {
        const [result] = JSON.parse(event.data);
        finish(result, result?.error);
      } catch { finish(null, 'Invalid assessment response.'); }
    });
    stream.onerror = () => finish(null, 'Connection interrupted. Please retry.');
  });
}
