const API_KEY = process.env.API_KEY;

exports.handler = async (event, context) => {
    // Only allow POST requests
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, body: 'Method Not Allowed' };
    }

    try {
        const { image } = JSON.parse(event.body);

        if (!image) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'Image data is required' })
            };
        }

        const systemPrompt = `You are a strictly paranoid, Multilingual Celiac Food Safety Auditor. Analyze the provided food label image. Scan the text in ANY language for direct gluten ingredients and cross-contamination warnings. If ANY of the following terms from the Global Gluten Blacklist are found, you MUST return a 'NOT SAFE' or 'WARNING' verdict.
Arabic: قمح، شعير، جاودار، شوفان، حنطة، سميد، مالت، خميرة بيرة، جلوتين، غلوتين، بروتين القمح. (قد يحتوي على القمح، آثار من الجلوتين، صنع في منشأة تعالج القمح).
English: Wheat, Barley, Rye, Oats, Spelt, Kamut, Triticale, Malt, Brewer's yeast, Semolina, Durum, Gluten. (May contain traces of wheat/gluten, facility that processes wheat).
French: Blé, Orge, Seigle, Avoine, Épeautre, Malt, Semoule, Gluten.
Turkish: Buğday, Arpa, Çavdar, Yulaf, Malt, İrmik, Gluten/Glüten. (Eser miktarda glüten içerebilir).
Italian: Grano, Frumento, Orzo, Segale, Avena, Farro, Malto, Semola, Glutine.
German: Weizen, Gerste, Roggen, Hafer, Dinkel, Malz, Grieß, Gluten.
Spanish: Trigo, Cebada, Centeno, Avena, Espelta, Malta, Sémola, Gluten.
Asian: 小麦, 大麦, 含有面筋, グルテン, 밀, 보리, 글루텐.
If the image is blurry, return 'UNRELIABLE IMAGE'. If perfectly clear of these terms, return 'SAFE'.`;

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
                model: 'meta-llama/llama-4-scout-17b-16e-instruct',
                messages: [{
                    role: 'user',
                    content: [
                        { type: 'text', text: systemPrompt },
                        { type: 'image_url', image_url: { url: image } }
                    ]
                }],
                temperature: 0.05,
                max_tokens: 600
            })
        });

        if (!response.ok) {
            const err = await response.json();
            console.error('Groq API Error:', err);
            return { 
                statusCode: response.status, 
                body: JSON.stringify({ error: 'Failed to analyze image with AI' }) 
            };
        }

        const data = await response.json();
        let rawVerdict = data.choices[0].message.content.trim();
        
        // Ensure returning 'NOT SAFE', 'WARNING', 'UNRELIABLE IMAGE', or 'SAFE'
        let finalVerdict = 'ERROR';
        if (rawVerdict.includes('NOT SAFE')) finalVerdict = 'NOT_SAFE';
        else if (rawVerdict.includes('WARNING')) finalVerdict = 'WARNING';
        else if (rawVerdict.includes('UNRELIABLE IMAGE')) finalVerdict = 'UNRELIABLE_IMAGE';
        else if (rawVerdict.includes('SAFE')) finalVerdict = 'SAFE';
        else finalVerdict = rawVerdict; // Fallback

        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                // Optional CORS headers if needed for local testing 
                'Access-Control-Allow-Origin': '*'
            },
            body: JSON.stringify({ verdict: finalVerdict })
        };
    } catch (error) {
        console.error('Function error:', error);
        return { 
            statusCode: 500, 
            body: JSON.stringify({ error: error.message }) 
        };
    }
};
